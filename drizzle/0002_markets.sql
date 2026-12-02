CREATE TABLE `market` (
	`id` text PRIMARY KEY NOT NULL,
	`question` text NOT NULL,
	`rules` text NOT NULL,
	`creator_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`closes_at` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`outcome` text,
	`resolved_at` integer,
	`volume` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`creator_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `market_status_idx` ON `market` (`status`,`closes_at`);--> statement-breakpoint
ALTER TABLE `ledger` ADD `market_id` text REFERENCES market(id) ON DELETE set null;