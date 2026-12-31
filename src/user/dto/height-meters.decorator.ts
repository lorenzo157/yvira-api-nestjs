import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import { Max, Min } from 'class-validator';

const message = 'La altura va en metros, entre 0.5 y 2.5 (por ejemplo 1.70)';

// The web sends back the height as text ("1.7000") when the profile is edited, so it is converted first
export const IsHeightMeters = () =>
  applyDecorators(
    Type(() => Number),
    Min(0.5, { message }),
    Max(2.5, { message }),
  );
