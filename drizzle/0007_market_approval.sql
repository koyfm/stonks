ALTER TABLE `market` ADD `reviewer_id` text REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null;--> statement-breakpoint
ALTER TABLE `market` ADD `reviewed_at` integer;--> statement-breakpoint
ALTER TABLE `market` ADD `rejection_reason` text;