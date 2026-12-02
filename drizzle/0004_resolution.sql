CREATE TABLE `resolution` (
	`market_id` text PRIMARY KEY NOT NULL,
	`outcome` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`proposer_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`disputer_id` text,
	`disputed_at` integer,
	`decider_id` text,
	`decided_at` integer,
	FOREIGN KEY (`market_id`) REFERENCES `market`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`proposer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`disputer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`decider_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
