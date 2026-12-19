-- Base dédiée aux tests d'intégration (créée une seule fois au premier démarrage).
CREATE DATABASE IF NOT EXISTS duka_test
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

GRANT ALL PRIVILEGES ON duka_test.* TO 'duka'@'%';

-- Droits nécessaires à `prisma migrate dev` en développement (base shadow).
-- En production, l'utilisateur applicatif n'a besoin que de SELECT/INSERT/
-- UPDATE/DELETE sur la base applicative.
GRANT ALL PRIVILEGES ON *.* TO 'duka'@'%' WITH GRANT OPTION;
FLUSH PRIVILEGES;
