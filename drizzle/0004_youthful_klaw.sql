CREATE TABLE "teachers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	CONSTRAINT "teachers_scope" UNIQUE("academy_id","id")
);
--> statement-breakpoint
CREATE TABLE "cohort_teachers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"teacher_id" uuid NOT NULL,
	"cohort_id" uuid NOT NULL,
	"hourly_rate" numeric(14, 2) NOT NULL,
	CONSTRAINT "assignments_scope" UNIQUE("academy_id","id","teacher_id"),
	CONSTRAINT "assignments_teacher_cohort" UNIQUE("academy_id","teacher_id","cohort_id"),
	CONSTRAINT "assignments_rate" CHECK ("cohort_teachers"."hourly_rate">0)
);
--> statement-breakpoint
CREATE TABLE "teaching_time" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"teacher_id" uuid NOT NULL,
	"assignment_id" uuid NOT NULL,
	"taught_on" date NOT NULL,
	"minutes" integer NOT NULL,
	"hourly_rate" numeric(14, 2) NOT NULL,
	"earned" numeric(14, 2) NOT NULL,
	"created_by" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"status" text DEFAULT 'posted' NOT NULL,
	"void_reason" text,
	"voided_by" uuid,
	"voided_at" timestamp with time zone,
	CONSTRAINT "time_request" UNIQUE("academy_id","request_id"),
	CONSTRAINT "time_values" CHECK ("teaching_time"."minutes">0 and "teaching_time"."minutes"<=1440 and "teaching_time"."hourly_rate">0 and "teaching_time"."earned">=0),
	CONSTRAINT "time_status" CHECK (("teaching_time"."status"='posted' and "teaching_time"."void_reason" is null and "teaching_time"."voided_by" is null and "teaching_time"."voided_at" is null) or ("teaching_time"."status"='void' and "teaching_time"."void_reason" is not null and "teaching_time"."voided_by" is not null and "teaching_time"."voided_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "teacher_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"teacher_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"paid_on" date NOT NULL,
	"method" text NOT NULL,
	"created_by" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"status" text DEFAULT 'paid' NOT NULL,
	"void_reason" text,
	"voided_by" uuid,
	"voided_at" timestamp with time zone,
	CONSTRAINT "teacher_payments_request" UNIQUE("academy_id","request_id"),
	CONSTRAINT "teacher_payments_amount" CHECK ("teacher_payments"."amount">0),
	CONSTRAINT "teacher_payments_method" CHECK ("teacher_payments"."method" in ('cash','bank','card')),
	CONSTRAINT "teacher_payments_status" CHECK (("teacher_payments"."status"='paid' and "teacher_payments"."void_reason" is null and "teacher_payments"."voided_by" is null and "teacher_payments"."voided_at" is null) or ("teacher_payments"."status"='void' and "teacher_payments"."void_reason" is not null and "teacher_payments"."voided_by" is not null and "teacher_payments"."voided_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"paid_on" date NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL,
	"method" text NOT NULL,
	"created_by" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"status" text DEFAULT 'posted' NOT NULL,
	"void_reason" text,
	"voided_by" uuid,
	"voided_at" timestamp with time zone,
	CONSTRAINT "expenses_request" UNIQUE("academy_id","request_id"),
	CONSTRAINT "expenses_amount" CHECK ("expenses"."amount">0),
	CONSTRAINT "expenses_method" CHECK ("expenses"."method" in ('cash','bank','card')),
	CONSTRAINT "expenses_status" CHECK (("expenses"."status"='posted' and "expenses"."void_reason" is null and "expenses"."voided_by" is null and "expenses"."voided_at" is null) or ("expenses"."status"='void' and "expenses"."void_reason" is not null and "expenses"."voided_by" is not null and "expenses"."voided_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "academies" ADD COLUMN "currency" text DEFAULT 'ILS' NOT NULL;--> statement-breakpoint
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohort_teachers" ADD CONSTRAINT "cohort_teachers_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohort_teachers" ADD CONSTRAINT "cohort_teachers_academy_id_teacher_id_teachers_academy_id_id_fk" FOREIGN KEY ("academy_id","teacher_id") REFERENCES "public"."teachers"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohort_teachers" ADD CONSTRAINT "cohort_teachers_academy_id_cohort_id_cohorts_academy_id_id_fk" FOREIGN KEY ("academy_id","cohort_id") REFERENCES "public"."cohorts"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_time" ADD CONSTRAINT "teaching_time_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_time" ADD CONSTRAINT "teaching_time_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_time" ADD CONSTRAINT "teaching_time_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_time" ADD CONSTRAINT "teaching_time_academy_id_assignment_id_teacher_id_cohort_teachers_academy_id_id_teacher_id_fk" FOREIGN KEY ("academy_id","assignment_id","teacher_id") REFERENCES "public"."cohort_teachers"("academy_id","id","teacher_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_payments" ADD CONSTRAINT "teacher_payments_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_payments" ADD CONSTRAINT "teacher_payments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_payments" ADD CONSTRAINT "teacher_payments_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_payments" ADD CONSTRAINT "teacher_payments_academy_id_teacher_id_teachers_academy_id_id_fk" FOREIGN KEY ("academy_id","teacher_id") REFERENCES "public"."teachers"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academies" ADD CONSTRAINT "academies_currency" CHECK ("academies"."currency"='ILS');