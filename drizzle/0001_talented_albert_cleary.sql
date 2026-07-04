CREATE TABLE `budget_support` (
	`id` int AUTO_INCREMENT NOT NULL,
	`submissionId` int NOT NULL,
	`travelSupport` text,
	`softwareSubscriptions` text,
	`otherSupport` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `budget_support_id` PRIMARY KEY(`id`),
	CONSTRAINT `budget_support_submissionId_unique` UNIQUE(`submissionId`)
);
--> statement-breakpoint
CREATE TABLE `course_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`courseCode` varchar(32) NOT NULL,
	`courseTitle` varchar(256) NOT NULL,
	`department` varchar(128) NOT NULL,
	`semester` varchar(64) NOT NULL,
	`enrollmentCount` int NOT NULL,
	`outlineFileKey` text,
	`outlineFileName` varchar(256),
	`status` enum('pending','under_review','approved','rejected') NOT NULL DEFAULT 'pending',
	`adminNotes` text,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `course_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `experiential_components` (
	`id` int AUTO_INCREMENT NOT NULL,
	`submissionId` int NOT NULL,
	`componentType` varchar(128) NOT NULL,
	`description` text NOT NULL,
	`learningObjectives` text NOT NULL,
	`hoursInvolved` decimal(6,2) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `experiential_components_id` PRIMARY KEY(`id`)
);
