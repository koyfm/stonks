PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_market` (
	`id` text PRIMARY KEY NOT NULL,
	`question` text NOT NULL,
	`rules` text NOT NULL,
	`creator_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`closes_at` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`outcome` text,
	`resolved_at` integer,
	`yes_shares` real DEFAULT 0 NOT NULL,
	`no_shares` real DEFAULT 0 NOT NULL,
	`liquidity` integer DEFAULT 25 NOT NULL,
	`volume` integer DEFAULT 0 NOT NULL,
	`has_image` integer DEFAULT false NOT NULL,
	`reviewer_id` text,
	`reviewed_at` integer,
	`rejection_reason` text,
	FOREIGN KEY (`creator_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_market`("id", "question", "rules", "creator_id", "created_at", "closes_at", "status", "outcome", "resolved_at", "yes_shares", "no_shares", "liquidity", "volume", "has_image", "reviewer_id", "reviewed_at", "rejection_reason") SELECT "id", "question", "rules", "creator_id", "created_at", "closes_at", "status", "outcome", "resolved_at", "yes_shares", "no_shares", "liquidity", "volume", "has_image", "reviewer_id", "reviewed_at", "rejection_reason" FROM `market`;--> statement-breakpoint
DROP TABLE `market`;--> statement-breakpoint
ALTER TABLE `__new_market` RENAME TO `market`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `market_status_idx` ON `market` (`status`,`closes_at`);--> statement-breakpoint
CREATE TABLE `__new_position` (
	`market_id` text NOT NULL,
	`user_id` text NOT NULL,
	`outcome` text NOT NULL,
	`shares` real DEFAULT 0 NOT NULL,
	`cost` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`market_id`, `user_id`, `outcome`),
	FOREIGN KEY (`market_id`) REFERENCES `market`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_position`("market_id", "user_id", "outcome", "shares", "cost") SELECT "market_id", "user_id", "outcome", "shares", "cost" FROM `position`;--> statement-breakpoint
DROP TABLE `position`;--> statement-breakpoint
ALTER TABLE `__new_position` RENAME TO `position`;--> statement-breakpoint
CREATE INDEX `position_user_idx` ON `position` (`user_id`);--> statement-breakpoint
CREATE TABLE `__new_trade` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`market_id` text NOT NULL,
	`user_id` text NOT NULL,
	`outcome` text NOT NULL,
	`side` text NOT NULL,
	`shares` real NOT NULL,
	`credits` integer NOT NULL,
	`yes_price` real NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`market_id`) REFERENCES `market`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_trade`("id", "market_id", "user_id", "outcome", "side", "shares", "credits", "yes_price", "created_at") SELECT "id", "market_id", "user_id", "outcome", "side", "shares", "credits", "yes_price", "created_at" FROM `trade`;--> statement-breakpoint
DROP TABLE `trade`;--> statement-breakpoint
ALTER TABLE `__new_trade` RENAME TO `trade`;--> statement-breakpoint
CREATE INDEX `trade_market_idx` ON `trade` (`market_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `trade_user_idx` ON `trade` (`user_id`);