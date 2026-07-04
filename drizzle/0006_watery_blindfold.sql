CREATE TABLE `component_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`submissionId` int NOT NULL,
	`componentId` int NOT NULL,
	`comment` text NOT NULL,
	`reviewerId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `component_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `course_submissions` MODIFY COLUMN `status` enum('draft','pending','under_review','approved','rejected','revision_requested') NOT NULL DEFAULT 'draft';