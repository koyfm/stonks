DROP TABLE `trade`;--> statement-breakpoint
DROP TABLE `order`;--> statement-breakpoint
DELETE FROM `market`;--> statement-breakpoint
DELETE FROM `ledger` WHERE `kind` IN ('order_hold', 'order_release');--> statement-breakpoint
CREATE TABLE `trade` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`market_id` text NOT NULL,
	`user_id` text NOT NULL,
	`outcome` text NOT NULL,
	`side` text NOT NULL,
	`shares` integer NOT NULL,
	`credits` integer NOT NULL,
	`yes_price` real NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`market_id`) REFERENCES `market`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `trade_market_idx` ON `trade` (`market_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `trade_user_idx` ON `trade` (`user_id`);--> statement-breakpoint
ALTER TABLE `market` ADD `yes_shares` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `market` ADD `no_shares` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `market` ADD `liquidity` integer DEFAULT 25 NOT NULL;--> statement-breakpoint
ALTER TABLE `market` DROP COLUMN `last_price`;
