// Tarefa 15b: passos do dia (PUT /day-logs/:date).
// Critérios C2–C7 do plano docs/plans/2026-11-28-passos.md; C1 em test/profile.e2e-spec.ts
// e C8 em test/today.e2e-spec.ts.
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import type { Server } from 'http';

type User = { id: string; token: string };
type DayLog = {
  date: string;
  marked: boolean;
  steps: number | null;
  stepsGoal: number | null;
  goalMet: boolean;
};

// Dias passados fixos (anteriores a qualquer execução do teste).
const D1 = '2026-11-20';
const D2 = '2026-11-21';
const D3 = '2026-11-22';

const todayIn = (timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
const tomorrowIn = (timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(
    new Date(Date.now() + 24 * 60 * 60 * 1000),
  );

describe('Passos do dia (tarefa 15b)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const userIds: string[] = [];

  const http = () => app.getHttpServer() as Server;
  const auth = (u: User) => ({ Authorization: `Bearer ${u.token}` });

  const signUp = async (timezone?: string): Promise<User> => {
    const email = `passos15b-${randomUUID()}@example.com`;
    const reg = await request(http())
      .post('/auth/register')
      .send({ name: 'Passos', email, password: 'password123' })
      .expect(201);
    const id = (reg.body as { id: string }).id;
    userIds.push(id);
    const login = await request(http())
      .post('/auth/login')
      .send({ email, password: 'password123' })
      .expect(201);
    const u = {
      id,
      token: (login.body as { accessToken: string }).accessToken,
    };
    if (timezone) await patchProfile(u, { timezone }).expect(200);
    return u;
  };

  const patchProfile = (u: User, body: Record<string, unknown>) =>
    request(http()).patch('/me/profile').set(auth(u)).send(body);
  const setGoal = (u: User, stepsGoal: number | null) =>
    patchProfile(u, { stepsGoal }).expect(200);
  const putDay = (u: User, date: string, body: unknown) =>
    request(http())
      .put(`/day-logs/${date}`)
      .set(auth(u))
      .send(body as object);
  const putOk = async (u: User, date: string, body: unknown) => {
    const res = await putDay(u, date, body);
    expect(res.status).toBe(200);
    return res.body as DayLog;
  };
  const rows = async (u: User) =>
    prisma.$queryRawUnsafe<
      { date: string; marked: boolean; steps: number | null }[]
    >(
      `SELECT to_char(date, 'YYYY-MM-DD') AS date, marked, steps
         FROM day_logs WHERE user_id = $1 ORDER BY date`,
      u.id,
    );
  const todaySteps = async (u: User, date: string) => {
    const res = await request(http())
      .get(`/today?date=${date}`)
      .set(auth(u))
      .expect(200);
    return (res.body as { steps: Record<string, unknown> }).steps;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    // Histórico sem cascade (ADR 0001): day_logs antes dos usuários.
    if (userIds.length) {
      await prisma.$executeRawUnsafe(
        'DELETE FROM day_logs WHERE user_id = ANY($1::text[])',
        userIds,
      );
    }
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
    await app.close();
  });

  describe('C2: registrar o dia', () => {
    it('toque no dia de hoje grava com a meta do perfil e devolve date AAAA-MM-DD', async () => {
      const u = await signUp();
      await setGoal(u, 8000);
      const today = todayIn('America/Sao_Paulo');
      const res = await putDay(u, today, { marked: true });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        date: today,
        marked: true,
        steps: null,
        stepsGoal: 8000,
        goalMet: true,
      });
      expect(typeof (res.body as DayLog).date).toBe('string');
      expect((res.body as DayLog).date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('número de passos abaixo da meta, sem toque → goalMet false', async () => {
      const u = await signUp();
      await setGoal(u, 8000);
      expect(await putOk(u, D1, { marked: false, steps: 5400 })).toEqual({
        date: D1,
        marked: false,
        steps: 5400,
        stepsGoal: 8000,
        goalMet: false,
      });
    });

    it('sem meta configurada o registro é aceito; goalMet é igual a marked', async () => {
      const u = await signUp();
      expect(await putOk(u, D1, { marked: false, steps: 50000 })).toEqual({
        date: D1,
        marked: false,
        steps: 50000,
        stepsGoal: null,
        goalMet: false,
      });
      expect(await putOk(u, D2, { marked: true })).toEqual({
        date: D2,
        marked: true,
        steps: null,
        stepsGoal: null,
        goalMet: true,
      });
    });

    it('sem token dá 401', async () => {
      await request(http())
        .put(`/day-logs/${D1}`)
        .send({ marked: true })
        .expect(401);
    });
  });

  describe('C3: corrigir e reenviar', () => {
    it('o segundo PUT substitui marked e steps; omitir steps limpa o número', async () => {
      const u = await signUp();
      await setGoal(u, 8000);
      await putOk(u, D1, { marked: true, steps: 3000 });
      expect(await putOk(u, D1, { marked: false, steps: 4000 })).toMatchObject({
        marked: false,
        steps: 4000,
      });
      expect(await putOk(u, D1, { marked: true })).toMatchObject({
        marked: true,
        steps: null,
      });
      expect(await rows(u)).toEqual([{ date: D1, marked: true, steps: null }]);
    });

    it('reenviar o mesmo corpo devolve o mesmo estado e mantém uma linha', async () => {
      const u = await signUp();
      await setGoal(u, 8000);
      const body = { marked: false, steps: 6000 };
      const first = await putOk(u, D1, body);
      const again = await putOk(u, D1, body);
      expect(again).toEqual(first);
      expect(await rows(u)).toHaveLength(1);
    });

    it('dois PUT simultâneos num dia sem registro: os dois 200, uma linha só', async () => {
      for (let i = 0; i < 5; i++) {
        const u = await signUp();
        await setGoal(u, 8000);
        const [a, b] = await Promise.all([
          putDay(u, D1, { marked: true }),
          putDay(u, D1, { marked: false, steps: 100 }),
        ]);
        expect(a.status).toBe(200);
        expect(b.status).toBe(200);
        expect(await rows(u)).toHaveLength(1);
      }
    });
  });

  it('C4: a meta guardada no dia é a do primeiro registro', async () => {
    const u = await signUp();
    await setGoal(u, 8000);
    await putOk(u, D1, { marked: true });
    await setGoal(u, 10000);
    expect(await putOk(u, D1, { marked: false, steps: 9500 })).toMatchObject({
      stepsGoal: 8000,
      goalMet: true,
    });
    expect(await todaySteps(u, D1)).toMatchObject({ goal: 8000 });
    expect(await putOk(u, D2, { marked: true })).toMatchObject({
      stepsGoal: 10000,
    });
  });

  it('C5: meta batida pelo número, sem mudar marked', async () => {
    const u = await signUp();
    await setGoal(u, 8000);
    expect(await putOk(u, D1, { marked: false, steps: 8000 })).toMatchObject({
      marked: false,
      goalMet: true,
    });
    expect(await putOk(u, D2, { marked: false, steps: 7999 })).toMatchObject({
      marked: false,
      goalMet: false,
    });
    expect(await putOk(u, D3, { marked: true, steps: 100 })).toMatchObject({
      marked: true,
      goalMet: true,
    });
  });

  describe('C6: validação', () => {
    let u: User;
    beforeAll(async () => {
      u = await signUp();
      await setGoal(u, 8000);
    });

    const invalidBody: Array<[string, unknown]> = [
      ['marked ausente', { steps: 100 }],
      ['marked null', { marked: null }],
      ['marked "true" (texto)', { marked: 'true' }],
      ['marked 1', { marked: 1 }],
      ['steps -1', { marked: true, steps: -1 }],
      ['steps 100001', { marked: true, steps: 100001 }],
      ['steps 1.5', { marked: true, steps: 1.5 }],
      ['steps "100" (texto)', { marked: true, steps: '100' }],
      ['campo desconhecido userId', { marked: true, userId: randomUUID() }],
      ['campo desconhecido stepsGoal', { marked: true, stepsGoal: 5000 }],
      ['campo desconhecido goalMet', { marked: true, goalMet: true }],
    ];
    for (const [name, body] of invalidBody) {
      it(`400 e nada gravado: ${name}`, async () => {
        const res = await putDay(u, D1, body);
        expect(res.status).toBe(400);
        expect(await rows(u)).toEqual([]);
      });
    }

    const invalidDate: Array<[string, string]> = [
      ['formato 20/11/2026', '20-11-2026'],
      ['com hora', '2026-11-20T00:00:00Z'],
      ['impossível 2026-02-30', '2026-02-30'],
      ['ano 0099', '0099-01-01'],
      ['ano 0000', '0000-01-01'],
    ];
    for (const [name, date] of invalidDate) {
      it(`400 e nada gravado: data ${name}`, async () => {
        const res = await putDay(u, encodeURIComponent(date), {
          marked: true,
        });
        expect(res.status).toBe(400);
        expect(await rows(u)).toEqual([]);
      });
    }

    it('400 e nada gravado: dia futuro no fuso do perfil', async () => {
      const res = await putDay(u, tomorrowIn('America/Sao_Paulo'), {
        marked: true,
      });
      expect(res.status).toBe(400);
      expect(await rows(u)).toEqual([]);
    });

    it('bordas aceitas: steps 0 e 100000', async () => {
      const v = await signUp();
      expect(await putOk(v, D1, { marked: false, steps: 0 })).toMatchObject({
        steps: 0,
      });
      expect(
        await putOk(v, D2, { marked: false, steps: 100000 }),
      ).toMatchObject({ steps: 100000 });
    });

    it('hoje é calculado no fuso do perfil, não em UTC (Kiritimati 200, Pago_Pago 400)', async () => {
      const kiri = await signUp('Pacific/Kiritimati');
      const pago = await signUp('Pacific/Pago_Pago');
      const kiriToday = todayIn('Pacific/Kiritimati');
      expect(await putOk(kiri, kiriToday, { marked: true })).toMatchObject({
        date: kiriToday,
      });
      const res = await putDay(pago, kiriToday, { marked: true });
      expect(res.status).toBe(400);
      expect(await rows(pago)).toEqual([]);
    });
  });

  it('C7: isolamento entre usuários', async () => {
    const u = await signUp();
    const v = await signUp();
    await setGoal(u, 8000);
    await putOk(u, D1, { marked: true, steps: 9000 });
    expect(await todaySteps(v, D1)).toEqual({
      goal: null,
      marked: false,
      count: null,
      goalMet: false,
    });
    expect(await putOk(v, D1, { marked: false, steps: 10 })).toMatchObject({
      marked: false,
      steps: 10,
      stepsGoal: null,
    });
    expect(await rows(u)).toEqual([{ date: D1, marked: true, steps: 9000 }]);
    expect(await rows(v)).toEqual([{ date: D1, marked: false, steps: 10 }]);
  });
});
