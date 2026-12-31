import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_EMAILS = 10_000;

// Counts by email and not by IP: behind the proxy of the university many people can share the same IP
@Injectable()
export class LoginAttempts {
  private readonly attempts = new Map<string, { count: number; expiresAt: number }>();

  // Call it before checking the password, so that simultaneous attempts are counted too
  register(email: string) {
    const key = this.key(email);
    const now = Date.now();

    let entry = this.attempts.get(key);
    if (!entry || entry.expiresAt <= now) {
      entry = { count: 0, expiresAt: now + WINDOW_MS };
      this.attempts.delete(key);
      this.attempts.set(key, entry);
      if (this.attempts.size > MAX_EMAILS) {
        // The first one is the oldest
        this.attempts.delete(this.attempts.keys().next().value);
      }
    }

    entry.count++;
    if (entry.count > MAX_ATTEMPTS) {
      const minutes = Math.ceil((entry.expiresAt - now) / 60_000);
      throw new HttpException(
        `Demasiados intentos. Probá de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  clear(email: string) {
    this.attempts.delete(this.key(email));
  }

  private key(email: string) {
    return email.trim().toLowerCase().slice(0, 255);
  }
}
