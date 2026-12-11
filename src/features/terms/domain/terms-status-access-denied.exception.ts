export class TermsStatusAccessDeniedException extends Error {
  constructor() {
    super(
      "Le statut d'acceptation des CGU n'est consultable que par le compte concerné ou par un administrateur.",
    );
    this.name = 'TermsStatusAccessDeniedException';
  }
}
