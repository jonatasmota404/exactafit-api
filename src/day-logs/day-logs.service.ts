import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PutDayLogDto } from './dto/put-day-log.dto';
import { goalMet } from './goal-met';

@Injectable()
export class DayLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async put(userId: string, date: string, dto: PutDayLogDto) {
    const { timezone } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { timezone: true },
    });
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
    }).format(new Date());
    if (date > today) throw new BadRequestException('Dia futuro');

    // Atômico (dois primeiros envios simultâneos não dão P2002); a meta do dia
    // é a do perfil no primeiro registro e não muda no conflito (PS4).
    const rows = await this.prisma.$queryRaw<
      { marked: boolean; steps: number | null; steps_goal: number | null }[]
    >`
      INSERT INTO day_logs (id, user_id, date, marked, steps, steps_goal, updated_at)
      SELECT gen_random_uuid()::text, u.id, ${date}::date, ${dto.marked}, ${dto.steps ?? null}::int, u.steps_goal, now()
      FROM users u WHERE u.id = ${userId}
      ON CONFLICT (user_id, date) DO UPDATE
        SET marked = EXCLUDED.marked, steps = EXCLUDED.steps, updated_at = now()
      RETURNING marked, steps, steps_goal`;
    const r = rows[0];
    return {
      date,
      marked: r.marked,
      steps: r.steps,
      stepsGoal: r.steps_goal,
      goalMet: goalMet(r.marked, r.steps, r.steps_goal),
    };
  }
}
