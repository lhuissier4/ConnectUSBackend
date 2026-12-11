/** Port de sortie : existence d'un compte, sans coupler `terms` à la feature `user`. */
export interface TermsUserLookup {
  exists(userId: number): Promise<boolean>;
}

export const TERMS_USER_LOOKUP_PORT = Symbol('TermsUserLookup');
