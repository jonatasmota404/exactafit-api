import {
  IsBoolean,
  IsInt,
  IsISO8601,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { DATE_ONLY } from '../../me/dto/update-profile.dto';

export class DayLogParamDto {
  // Mesmas regras de ListMealLogsDto (strict recusa 2026-02-30); ano 0000–0099 também é recusado.
  @Matches(DATE_ONLY)
  @Matches(/^(?!00)/)
  @IsISO8601({ strict: true })
  date!: string;
}

export class PutDayLogDto {
  @IsBoolean()
  marked!: boolean;

  // Omitido ou null: o dia fica sem número.
  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsInt()
  @Min(0)
  @Max(100000)
  steps?: number | null;
}
