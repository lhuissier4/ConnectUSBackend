/** Appelant identifié par sa session, posé sur `request.user`. */
export interface AuthenticatedUser {
  id: number;
  isAdmin: boolean;
}
