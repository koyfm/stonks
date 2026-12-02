CREATE TABLE `order` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`market_id` text NOT NULL,
	`user_id` text NOT NULL,
	`outcome` text NOT NULL,
	`side` text NOT NULL,
	`price` integer NOT NULL,
	`shares` integer NOT NULL,
	`remaining` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`market_id`) REFERENCES `market`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `order_book_idx` ON `order` (`market_id`,`status`);--> statement-breakpoint
CREATE INDEX `order_user_idx` ON `order` (`user_id`,`status`);--> statement-breakpoint
CREATE TABLE `position` (
	`market_id` text NOT NULL,
	`user_id` text NOT NULL,
	`outcome` text NOT NULL,
	`shares` integer DEFAULT 0 NOT NULL,
	`cost` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`market_id`, `user_id`, `outcome`),
	FOREIGN KEY (`market_id`) REFERENCES `market`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `position_user_idx` ON `position` (`user_id`);--> statement-breakpoint
CREATE TABLE `trade` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`market_id` text NOT NULL,
	`maker_order_id` integer NOT NULL,
	`taker_order_id` integer NOT NULL,
	`yes_price` integer NOT NULL,
	`shares` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`market_id`) REFERENCES `market`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`maker_order_id`) REFERENCES `order`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`taker_order_id`) REFERENCES `order`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `trade_market_idx` ON `trade` (`market_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `market` ADD `last_price` integer;