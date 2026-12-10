# Versions des CGU

Chaque fichier `vN.md` est une version **publiée et immuable** des conditions d'utilisation.

- **Ne jamais modifier** un fichier déjà publié : des utilisateurs ont accepté cette version précise, et le front compare les versions pour afficher un changelog.
- Pour corriger ou faire évoluer le texte : créer `v(N+1).md`, puis mettre à jour `CURRENT_TERMS_VERSION` dans `../domain/current-terms-version.ts`.
- La numérotation est contiguë à partir de `v1` (vérifié par `terms-versions.spec.ts`).
- Seuls les fichiers `vN.md` sont servis et copiés au build (cf. `assets` dans `nest-cli.json`).
