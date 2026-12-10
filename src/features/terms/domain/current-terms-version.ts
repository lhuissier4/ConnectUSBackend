/**
 * Version courante des CGU : celle qu'un nouvel utilisateur doit accepter.
 *
 * Les versions publiées (`content/vN.md`) sont IMMUABLES : une correction du
 * texte crée un nouveau fichier `v(N+1).md` et fait avancer cette constante,
 * on ne modifie jamais un fichier déjà publié.
 */
export const CURRENT_TERMS_VERSION = 'v1';

/** Format d'une version : `v` suivi d'un entier strictement positif. */
export const TERMS_VERSION_PATTERN = /^v[1-9]\d*$/;
