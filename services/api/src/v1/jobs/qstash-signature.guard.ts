import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { Receiver } from '@upstash/qstash';
import { createHash } from 'crypto';
import { ACCESS_KEY } from '@/common/authz/access';
import { RedisService } from '@/common/config/redis/redis.service';
import { IS_PUBLIC_KEY } from '@/v1/auth/auth.decorator';

export const QSTASH_REPLAY_PREFIX = 'jobs:replay:';
export const QSTASH_REPLAY_SECONDS = 360;
export const QSTASH_CLOCK_TOLERANCE_SECONDS = 5;

@Injectable()
export class QStashSignatureGuard implements CanActivate {
  private readonly logger = new Logger(QStashSignatureGuard.name);

  constructor(private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const signature = req.headers?.['upstash-signature'];
    const current = process.env.QSTASH_CURRENT_SIGNING_KEY;
    const next = process.env.QSTASH_NEXT_SIGNING_KEY;
    const base = (process.env.API_PUBLIC_URL ?? '').replace(/\/+$/, '');

    if (typeof signature !== 'string' || !signature || !current || !next || !base) {
      throw new UnauthorizedException('QStash credentials required');
    }

    const body = Buffer.isBuffer(req.rawBody) ? req.rawBody.toString('utf8') : '';
    const path = String(req.originalUrl).split('?')[0];

    try {
      await new Receiver({ currentSigningKey: current, nextSigningKey: next }).verify({
        signature,
        body,
        url: `${base}${path}`,
        clockTolerance: QSTASH_CLOCK_TOLERANCE_SECONDS,
      });
    } catch {
      throw new UnauthorizedException('Invalid QStash signature');
    }

    await this.rejectReplay(signature);
    return true;
  }

  private async rejectReplay(signature: string): Promise<void> {
    const key = QSTASH_REPLAY_PREFIX + createHash('sha256').update(signature).digest('hex');
    try {
      const result = await this.redis.client.set(key, '1', 'EX', QSTASH_REPLAY_SECONDS, 'NX');
      if (result === null) throw new UnauthorizedException('Replayed QStash delivery');
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      this.logger.warn(`Replay cache unavailable (${(error as Error).message}); allowing delivery`);
    }
  }
}

export const QStashOnly = () =>
  applyDecorators(
    SetMetadata(IS_PUBLIC_KEY, true),
    SetMetadata(ACCESS_KEY, 'internal'),
    UseGuards(QStashSignatureGuard),
  );
