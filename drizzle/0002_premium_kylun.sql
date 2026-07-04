ALTER TABLE `course_submissions` ADD `criteriaWrittenExamBelow50` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `course_submissions` ADD `criteriaMinThreeEvalParams` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `course_submissions` ADD `criteriaExperientialComponent` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `course_submissions` ADD `criteriaContactHours` boolean DEFAULT false NOT NULL;