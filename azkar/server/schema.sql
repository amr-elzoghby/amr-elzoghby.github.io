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
CREATE TABLE `daily` (
	`reader` text NOT NULL,
	`date` text NOT NULL,
	`morning` integer DEFAULT 0 NOT NULL,
	`evening` integer DEFAULT 0 NOT NULL,
	`istighfar` integer DEFAULT 0 NOT NULL,
	`tahlil` integer DEFAULT 0 NOT NULL,
	`completed` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`reader`, `date`)
);
--> statement-breakpoint
ALTER TABLE `readers` ADD `since` text;--> statement-breakpoint
ALTER TABLE `readers` ADD `paired` text;
ALTER TABLE `daily` ADD `am_rev` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `daily` ADD `pm_rev` integer DEFAULT 0 NOT NULL;
CREATE TABLE `quran_days` (
	`reader` text NOT NULL,
	`date` text NOT NULL,
	`start` integer NOT NULL,
	`pages` integer NOT NULL,
	`goal` integer NOT NULL,
	`usual` integer NOT NULL,
	`rev` integer NOT NULL,
	PRIMARY KEY(`reader`, `date`)
);

CREATE TABLE `kahf_days` (
	`reader` text NOT NULL,
	`date` text NOT NULL,
	`pages` integer DEFAULT 0 NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`reader`, `date`)
);

