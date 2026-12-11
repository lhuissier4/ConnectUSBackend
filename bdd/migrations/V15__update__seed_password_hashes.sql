-- Réécrit les hachés bcrypt du seed (V5) en argon2id, seul algorithme lu par
-- le serveur. Mot de passe de ces comptes de démonstration : 'password'.
-- NE PAS exécuter sur une base de production.
UPDATE user_accounts
SET password_hash = '$argon2id$v=19$m=65536,t=3,p=4$NXdLiF33E/yzRHwx3HrNKw$ec2N5UE2nNB6CyHeHtjqjuFKJhEaDl4LWuFXqLdmPEA'
WHERE password_hash LIKE '$2b$%';
