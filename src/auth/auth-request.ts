export interface Session {
  idUser: number;
  firstName: string;
  role: string;
  idSession: string;
  expiresAt: Date;
}

// What JwtStrategy leaves in the request once the session is validated
export interface AuthRequest {
  user: Session;
}
