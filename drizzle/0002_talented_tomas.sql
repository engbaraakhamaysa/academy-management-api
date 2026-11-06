ALTER TABLE "cohorts" ADD CONSTRAINT "cohorts_course_scope" UNIQUE("academy_id","id","course_id");--> statement-breakpoint
CREATE TABLE "enrollments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"student_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"cohort_id" uuid NOT NULL,
	"fee" numeric(14, 2) NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	CONSTRAINT "enrollments_scope" UNIQUE("academy_id","id"),
	CONSTRAINT "enrollments_student_scope" UNIQUE("academy_id","id","student_id"),
	CONSTRAINT "enrollments_fee" CHECK ("enrollments"."fee" >= 0),
	CONSTRAINT "enrollments_status" CHECK ("enrollments"."status" in ('active','withdrawn','switched'))
);
--> statement-breakpoint
CREATE TABLE "enrollment_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"cohort_id" uuid NOT NULL,
	"price" numeric(14, 2) NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"entered_on" date NOT NULL,
	"exited_on" date,
	CONSTRAINT "segments_scope" UNIQUE("academy_id","id"),
	CONSTRAINT "segments_dates" CHECK ("enrollment_segments"."ends_on" > "enrollment_segments"."starts_on" and ("enrollment_segments"."exited_on" is null or "enrollment_segments"."exited_on" >= "enrollment_segments"."entered_on")),
	CONSTRAINT "segments_price" CHECK ("enrollment_segments"."price" > 0)
);
--> statement-breakpoint
CREATE TABLE "receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"student_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"method" text NOT NULL,
	"paid_on" date NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"created_by" uuid NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"void_reason" text,
	"voided_at" timestamp with time zone,
	"voided_by" uuid,
	CONSTRAINT "receipts_scope" UNIQUE("academy_id","id"),
	CONSTRAINT "receipts_student_scope" UNIQUE("academy_id","id","student_id"),
	CONSTRAINT "receipts_request" UNIQUE("academy_id","request_id"),
	CONSTRAINT "receipts_amount" CHECK ("receipts"."amount" > 0),
	CONSTRAINT "receipts_method" CHECK ("receipts"."method" in ('cash','bank','card')),
	CONSTRAINT "receipts_status" CHECK (("receipts"."status" = 'confirmed' and "receipts"."void_reason" is null and "receipts"."voided_at" is null and "receipts"."voided_by" is null) or ("receipts"."status" = 'void' and "receipts"."void_reason" is not null and "receipts"."voided_at" is not null and "receipts"."voided_by" is not null))
);
--> statement-breakpoint
CREATE TABLE "receipt_allocations" (
	"academy_id" uuid NOT NULL,
	"receipt_id" uuid NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	CONSTRAINT "receipt_allocations_receipt_id_enrollment_id_pk" PRIMARY KEY("receipt_id","enrollment_id"),
	CONSTRAINT "allocations_amount" CHECK ("receipt_allocations"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_academy_id_student_id_students_academy_id_id_fk" FOREIGN KEY ("academy_id","student_id") REFERENCES "public"."students"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_academy_id_cohort_id_course_id_cohorts_academy_id_id_course_id_fk" FOREIGN KEY ("academy_id","cohort_id","course_id") REFERENCES "public"."cohorts"("academy_id","id","course_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollment_segments" ADD CONSTRAINT "enrollment_segments_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollment_segments" ADD CONSTRAINT "enrollment_segments_academy_id_enrollment_id_enrollments_academy_id_id_fk" FOREIGN KEY ("academy_id","enrollment_id") REFERENCES "public"."enrollments"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollment_segments" ADD CONSTRAINT "enrollment_segments_academy_id_cohort_id_cohorts_academy_id_id_fk" FOREIGN KEY ("academy_id","cohort_id") REFERENCES "public"."cohorts"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_academy_id_student_id_students_academy_id_id_fk" FOREIGN KEY ("academy_id","student_id") REFERENCES "public"."students"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt_allocations" ADD CONSTRAINT "receipt_allocations_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt_allocations" ADD CONSTRAINT "receipt_allocations_academy_id_receipt_id_student_id_receipts_academy_id_id_student_id_fk" FOREIGN KEY ("academy_id","receipt_id","student_id") REFERENCES "public"."receipts"("academy_id","id","student_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt_allocations" ADD CONSTRAINT "receipt_allocations_academy_id_enrollment_id_student_id_enrollments_academy_id_id_student_id_fk" FOREIGN KEY ("academy_id","enrollment_id","student_id") REFERENCES "public"."enrollments"("academy_id","id","student_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "enrollments_active_course" ON "enrollments" USING btree ("academy_id","student_id","course_id") WHERE "enrollments"."status" = 'active';--> statement-breakpoint
