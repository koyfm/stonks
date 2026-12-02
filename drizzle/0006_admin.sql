CREATE TABLE `audit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`actor_id` text,
	`target_id` text,
	`action` text NOT NULL,
	`details` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`target_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_created_idx` ON `audit` (`created_at`);--> statement-breakpoint
CREATE INDEX `audit_target_idx` ON `audit` (`target_id`);--> statement-breakpoint
CREATE TABLE `setting` (
	`key` text PRIMARY KEY NOT NULL,
	`value` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `session` ADD `impersonated_by` text;--> statement-breakpoint
ALTER TABLE `user` ADD `role` text;--> statement-breakpoint
ALTER TABLE `user` ADD `banned` integer DEFAULT false;--> statement-breakpoint
ALTER TABLE `user` ADD `ban_reason` text;--> statement-breakpoint
ALTER TABLE `user` ADD `ban_expires` integer;--> statement-breakpoint
ALTER TABLE `resolution` ADD `bond` integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE `resolution` ADD `dispute_window_hours` integer DEFAULT 2 NOT NULL;--> statement-breakpoint
UPDATE `user` SET `role` = (SELECT `role` FROM `profile` WHERE `profile`.`user_id` = `user`.`id`);--> statement-breakpoint
ALTER TABLE `profile` DROP COLUMN `role`;