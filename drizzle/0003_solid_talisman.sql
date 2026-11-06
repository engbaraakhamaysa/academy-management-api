CREATE TABLE "enrollment_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"new_enrollment_id" uuid,
	"kind" text NOT NULL,
	"effective_on" date NOT NULL,
	"fee_before" numeric(14, 2) NOT NULL,
	"fee_after" numeric(14, 2) NOT NULL,
	"reason" text NOT NULL,
	"created_by" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	CONSTRAINT "events_request" UNIQUE("academy_id","request_id")
);
--> statement-breakpoint
CREATE TABLE "credit_transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"student_id" uuid NOT NULL,
	"from_enrollment_id" uuid NOT NULL,
	"to_enrollment_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"created_by" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"reversed_at" timestamp with time zone,
	"reversed_by" uuid,
	"reverse_reason" text,
	CONSTRAINT "credit_request" UNIQUE("academy_id","request_id"),
	CONSTRAINT "credit_amount" CHECK ("credit_transfers"."amount">0 and "credit_transfers"."from_enrollment_id" <> "credit_transfers"."to_enrollment_id"),
	CONSTRAINT "credit_status" CHECK (("credit_transfers"."status"='active' and "credit_transfers"."reversed_at" is null and "credit_transfers"."reversed_by" is null and "credit_transfers"."reverse_reason" is null) or ("credit_transfers"."status"='reversed' and "credit_transfers"."reversed_at" is not null and "credit_transfers"."reversed_by" is not null and "credit_transfers"."reverse_reason" is not null))
);
--> statement-breakpoint
CREATE TABLE "refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"student_id" uuid NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"paid_on" date NOT NULL,
	"reason" text NOT NULL,
	"created_by" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"status" text DEFAULT 'paid' NOT NULL,
	"reversed_at" timestamp with time zone,
	"reversed_by" uuid,
	"returned_on" date,
	"reverse_reason" text,
	CONSTRAINT "refund_request" UNIQUE("academy_id","request_id"),
	CONSTRAINT "refund_amount" CHECK ("refunds"."amount">0),
	CONSTRAINT "refund_status" CHECK (("refunds"."status"='paid' and "refunds"."reversed_at" is null and "refunds"."reversed_by" is null and "refunds"."returned_on" is null and "refunds"."reverse_reason" is null) or ("refunds"."status"='reversed' and "refunds"."reversed_at" is not null and "refunds"."reversed_by" is not null and "refunds"."returned_on" >= "refunds"."paid_on" and "refunds"."reverse_reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "enrollment_events" ADD CONSTRAINT "enrollment_events_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollment_events" ADD CONSTRAINT "enrollment_events_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollment_events" ADD CONSTRAINT "enrollment_events_academy_id_enrollment_id_enrollments_academy_id_id_fk" FOREIGN KEY ("academy_id","enrollment_id") REFERENCES "public"."enrollments"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollment_events" ADD CONSTRAINT "enrollment_events_academy_id_new_enrollment_id_enrollments_academy_id_id_fk" FOREIGN KEY ("academy_id","new_enrollment_id") REFERENCES "public"."enrollments"("academy_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_transfers" ADD CONSTRAINT "credit_transfers_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_transfers" ADD CONSTRAINT "credit_transfers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_transfers" ADD CONSTRAINT "credit_transfers_reversed_by_users_id_fk" FOREIGN KEY ("reversed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_transfers" ADD CONSTRAINT "credit_transfers_academy_id_from_enrollment_id_student_id_enrollments_academy_id_id_student_id_fk" FOREIGN KEY ("academy_id","from_enrollment_id","student_id") REFERENCES "public"."enrollments"("academy_id","id","student_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_transfers" ADD CONSTRAINT "credit_transfers_academy_id_to_enrollment_id_student_id_enrollments_academy_id_id_student_id_fk" FOREIGN KEY ("academy_id","to_enrollment_id","student_id") REFERENCES "public"."enrollments"("academy_id","id","student_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_academy_id_academies_id_fk" FOREIGN KEY ("academy_id") REFERENCES "public"."academies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_reversed_by_users_id_fk" FOREIGN KEY ("reversed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_academy_id_enrollment_id_student_id_enrollments_academy_id_id_student_id_fk" FOREIGN KEY ("academy_id","enrollment_id","student_id") REFERENCES "public"."enrollments"("academy_id","id","student_id") ON DELETE cascade ON UPDATE no action;