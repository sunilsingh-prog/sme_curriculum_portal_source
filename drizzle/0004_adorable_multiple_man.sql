CREATE TABLE `deadline_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deadlineDate` timestamp NOT NULL,
	`isOpenOverride` boolean,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deadline_config_id` PRIMARY KEY(`id`)
);
