-- Devise par défaut des commandes : DZD (dinar algérien).

ALTER TABLE "orders" ALTER COLUMN "currency" SET DEFAULT 'DZD';
