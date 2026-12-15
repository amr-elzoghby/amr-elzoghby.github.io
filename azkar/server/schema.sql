CREATE TABLE `readers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`partner` text,
	`invitation` text,
	`expires` integer,
	`day` text DEFAULT '' NOT NULL,
	`morning` integer DEFAULT 0 NOT NULL,
	`evening` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `readers_partner_unique` ON `readers` (`partner`);--> statement-breakpoint
CREATE UNIQUE INDEX `readers_invitation_unique` ON `readers` (`invitation`);