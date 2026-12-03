CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"is_super_admin" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);

--> statement-breakpoint
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"active_organization_id" uuid,
	"user_id" uuid NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);

--> statement-breakpoint
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "sign_in" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"organization_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_agent" text
);

--> statement-breakpoint
ALTER TABLE "sign_in" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);

--> statement-breakpoint
ALTER TABLE "account" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
ALTER TABLE "verification" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);

--> statement-breakpoint
ALTER TABLE "rate_limit" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "organization" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"logo" text,
	"metadata" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "organization_slug_unique" UNIQUE("slug")
);

--> statement-breakpoint
ALTER TABLE "organization" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "member" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'team' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_role_check" CHECK (role in ('admin', 'manager', 'team'))
);

--> statement-breakpoint
ALTER TABLE "member" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"inviter_id" uuid NOT NULL
);

--> statement-breakpoint
ALTER TABLE "invitation" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "access_grant" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"organization_id" uuid NOT NULL,
	"role" text NOT NULL,
	"is_super_admin" boolean DEFAULT false NOT NULL,
	"team_email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_grant_role_check" CHECK (role in ('admin', 'manager', 'team')),
	CONSTRAINT "access_grant_email_check" CHECK (email = lower(btrim(email)))
);

--> statement-breakpoint
ALTER TABLE "access_grant" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "customer" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"name" text NOT NULL,
	"code" text DEFAULT '' NOT NULL,
	"types" text DEFAULT '' NOT NULL,
	"icon" text DEFAULT '' NOT NULL,
	"logo" text DEFAULT '' NOT NULL,
	"picture" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"website" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "customer" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "contact" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"customer_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"photo" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "contact" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "change" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"table_name" text NOT NULL,
	"row_id" uuid NOT NULL,
	"operation" text NOT NULL,
	"before" jsonb,
	"after" jsonb
);

--> statement-breakpoint
ALTER TABLE "change" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "team" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"name" text NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"labels" text DEFAULT '' NOT NULL,
	"role" text DEFAULT 'team' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"photo" text DEFAULT '' NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"rank" integer DEFAULT 3 NOT NULL,
	"user_id" uuid,
	"last_seen" timestamp with time zone,
	"online_since" timestamp with time zone,
	"device" text,
	"device_name" text,
	CONSTRAINT "team_role_check" CHECK (role in ('admin', 'manager', 'team'))
);

--> statement-breakpoint
ALTER TABLE "team" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "transport" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"name" text NOT NULL,
	"mode" text NOT NULL,
	"picture" text DEFAULT '' NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"particulars" jsonb DEFAULT '{}'::jsonb NOT NULL
);

--> statement-breakpoint
ALTER TABLE "transport" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "facility" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"picture" text DEFAULT '' NOT NULL,
	"contact_name" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "facility" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "place" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"name" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"parts" jsonb
);

--> statement-breakpoint
ALTER TABLE "place" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "organization_details" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"email_domain" text,
	"logo" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"group_email" text DEFAULT '' NOT NULL,
	"website" text DEFAULT '' NOT NULL,
	"disclaimer_opening" text DEFAULT '' NOT NULL,
	"disclaimer_note" text DEFAULT '' NOT NULL,
	"closing" text DEFAULT '' NOT NULL,
	"signoff" text DEFAULT '' NOT NULL,
	CONSTRAINT "organization_details_email_domain_check" CHECK (email_domain = lower(btrim(email_domain)) and position('@' in email_domain) = 0)
);

--> statement-breakpoint
ALTER TABLE "organization_details" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "disclaimer_point" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"details_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"text" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "disclaimer_point" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "help_text" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"key" text NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"text" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "help_text" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "project" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text DEFAULT '' NOT NULL,
	"subtitle" text DEFAULT '' NOT NULL,
	"project_type" text DEFAULT '' NOT NULL,
	"customer_id" uuid,
	"contact_id" uuid,
	"team_lead_id" uuid,
	"location" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Draft' NOT NULL,
	"status_before_sent" text DEFAULT '' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"day" text DEFAULT '' NOT NULL,
	"job" integer DEFAULT 1 NOT NULL,
	"customer_reference" text DEFAULT '' NOT NULL,
	"introduction" text DEFAULT '' NOT NULL,
	"created_by" uuid
);

--> statement-breakpoint
ALTER TABLE "project" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "project_team" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "project_team" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "personnel_company" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"company" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "personnel_company" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "personnel_person" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "personnel_person" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"source" text DEFAULT '' NOT NULL,
	"english" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "translation" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "panel" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"key" text DEFAULT '' NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"icon" text DEFAULT '' NOT NULL,
	"control" text DEFAULT 'locked' NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"grid" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "panel" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "file" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"for_table" text NOT NULL,
	"for_column" text NOT NULL,
	"for_id" uuid,
	"path" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"type" text NOT NULL,
	"size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"taken_at" timestamp with time zone,
	"latitude" double precision,
	"longitude" double precision,
	"taken_from" text DEFAULT '' NOT NULL,
	"metadata" jsonb,
	"original_path" text,
	"original_type" text,
	"original_size" integer,
	"original_width" integer,
	"original_height" integer,
	"metadata_carried" text DEFAULT '' NOT NULL,
	"uploaded_by" uuid
);

--> statement-breakpoint
ALTER TABLE "file" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "photo_group" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"panel_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"layout" integer DEFAULT 4 NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"grid" text DEFAULT '' NOT NULL,
	"is_auto" boolean DEFAULT false NOT NULL,
	"ratio" text DEFAULT '4:3' NOT NULL,
	"fit" text DEFAULT 'fill' NOT NULL,
	"direction" text DEFAULT 'auto' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "photo_group" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "photo" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"file" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"crop" jsonb,
	"kind" text DEFAULT 'photo' NOT NULL,
	"source" text DEFAULT '' NOT NULL,
	"page_count" integer DEFAULT 0 NOT NULL,
	"duration" double precision DEFAULT 0 NOT NULL,
	"edit" jsonb,
	"own_layout" integer DEFAULT 0 NOT NULL,
	"latitude" double precision,
	"longitude" double precision
);

--> statement-breakpoint
ALTER TABLE "photo" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "stop" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"panel_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"point" text DEFAULT '' NOT NULL,
	"leg" text DEFAULT '' NOT NULL,
	"transport_id" uuid,
	"facility_id" uuid,
	"mode" text DEFAULT '' NOT NULL,
	"is_extra" boolean DEFAULT false NOT NULL
);

--> statement-breakpoint
ALTER TABLE "stop" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "item" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"panel_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"quantity" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "item" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "item_attachment" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"panel_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"file" text DEFAULT '' NOT NULL,
	"kind" text DEFAULT 'photo' NOT NULL,
	"layout" integer DEFAULT 4 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "item_attachment" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "time_log_day" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"panel_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"date" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "time_log_day" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "time_log_entry" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"day_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"time" text DEFAULT '' NOT NULL,
	"activity" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "time_log_entry" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "pinned" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"user_id" uuid NOT NULL,
	"page" text NOT NULL,
	"record_id" uuid NOT NULL,
	"pinned_at" text NOT NULL
);

--> statement-breakpoint
ALTER TABLE "pinned" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "seen" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"user_id" uuid NOT NULL,
	"line" text NOT NULL,
	"seen_at" text NOT NULL
);

--> statement-breakpoint
ALTER TABLE "seen" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "activity_event" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"user_id" uuid,
	"organization_id" uuid,
	"email" text,
	"project_id" uuid,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
ALTER TABLE "activity_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "signature" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"team_id" uuid NOT NULL,
	"photo" text,
	"banner" text,
	"photo_edit" jsonb,
	"photo_link" text,
	"banners" jsonb,
	"photo_list" jsonb,
	"banner_list" jsonb,
	"group_emails" jsonb
);

--> statement-breakpoint
ALTER TABLE "signature" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "group_email" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"email" text NOT NULL,
	"name" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "group_email" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "signature_live" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"owner" text NOT NULL,
	"photo" text,
	"banner" jsonb,
	"fallback" jsonb,
	"campaigns" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"name" text,
	"earlier_names" text[] DEFAULT '{}'::text[] NOT NULL
);

--> statement-breakpoint
ALTER TABLE "signature_live" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "signature_campaign" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"kind" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"banner" text NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"starts_on" text,
	"ends_on" text,
	"is_everyone" boolean DEFAULT true NOT NULL,
	"picked" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"left_out" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rank" integer DEFAULT 0 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "signature_campaign" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "signature_banner" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"folder" text NOT NULL,
	"name" text NOT NULL,
	"event_date" text,
	"version" integer DEFAULT 1 NOT NULL,
	"file" text NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"source" text NOT NULL,
	"copied_from" text,
	"made" text NOT NULL
);

--> statement-breakpoint
ALTER TABLE "signature_banner" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sign_in" ADD CONSTRAINT "sign_in_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviter_id_user_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "access_grant" ADD CONSTRAINT "access_grant_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "customer" ADD CONSTRAINT "customer_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "contact" ADD CONSTRAINT "contact_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "contact" ADD CONSTRAINT "contact_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "change" ADD CONSTRAINT "change_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "change" ADD CONSTRAINT "change_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "team" ADD CONSTRAINT "team_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "team" ADD CONSTRAINT "team_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "transport" ADD CONSTRAINT "transport_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "facility" ADD CONSTRAINT "facility_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "place" ADD CONSTRAINT "place_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "organization_details" ADD CONSTRAINT "organization_details_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "disclaimer_point" ADD CONSTRAINT "disclaimer_point_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "disclaimer_point" ADD CONSTRAINT "disclaimer_point_details_id_organization_details_id_fk" FOREIGN KEY ("details_id") REFERENCES "public"."organization_details"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "help_text" ADD CONSTRAINT "help_text_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_team_lead_id_team_id_fk" FOREIGN KEY ("team_lead_id") REFERENCES "public"."team"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project_team" ADD CONSTRAINT "project_team_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project_team" ADD CONSTRAINT "project_team_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "project_team" ADD CONSTRAINT "project_team_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "personnel_company" ADD CONSTRAINT "personnel_company_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "personnel_company" ADD CONSTRAINT "personnel_company_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "personnel_person" ADD CONSTRAINT "personnel_person_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "personnel_person" ADD CONSTRAINT "personnel_person_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "personnel_person" ADD CONSTRAINT "personnel_person_company_id_personnel_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."personnel_company"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "translation" ADD CONSTRAINT "translation_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "translation" ADD CONSTRAINT "translation_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "panel" ADD CONSTRAINT "panel_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "panel" ADD CONSTRAINT "panel_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "file" ADD CONSTRAINT "file_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "file" ADD CONSTRAINT "file_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "photo_group" ADD CONSTRAINT "photo_group_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "photo_group" ADD CONSTRAINT "photo_group_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "photo_group" ADD CONSTRAINT "photo_group_panel_id_panel_id_fk" FOREIGN KEY ("panel_id") REFERENCES "public"."panel"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "photo_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "photo_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "photo_group_id_photo_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."photo_group"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "stop" ADD CONSTRAINT "stop_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "stop" ADD CONSTRAINT "stop_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "stop" ADD CONSTRAINT "stop_panel_id_panel_id_fk" FOREIGN KEY ("panel_id") REFERENCES "public"."panel"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "stop" ADD CONSTRAINT "stop_transport_id_transport_id_fk" FOREIGN KEY ("transport_id") REFERENCES "public"."transport"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "stop" ADD CONSTRAINT "stop_facility_id_facility_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facility"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item" ADD CONSTRAINT "item_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item" ADD CONSTRAINT "item_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item" ADD CONSTRAINT "item_panel_id_panel_id_fk" FOREIGN KEY ("panel_id") REFERENCES "public"."panel"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_attachment" ADD CONSTRAINT "item_attachment_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_attachment" ADD CONSTRAINT "item_attachment_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_attachment" ADD CONSTRAINT "item_attachment_panel_id_panel_id_fk" FOREIGN KEY ("panel_id") REFERENCES "public"."panel"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "time_log_day" ADD CONSTRAINT "time_log_day_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "time_log_day" ADD CONSTRAINT "time_log_day_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "time_log_day" ADD CONSTRAINT "time_log_day_panel_id_panel_id_fk" FOREIGN KEY ("panel_id") REFERENCES "public"."panel"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "time_log_entry" ADD CONSTRAINT "time_log_entry_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "time_log_entry" ADD CONSTRAINT "time_log_entry_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "time_log_entry" ADD CONSTRAINT "time_log_entry_day_id_time_log_day_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."time_log_day"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "pinned" ADD CONSTRAINT "pinned_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "pinned" ADD CONSTRAINT "pinned_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "seen" ADD CONSTRAINT "seen_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "seen" ADD CONSTRAINT "seen_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity_event" ADD CONSTRAINT "activity_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "signature" ADD CONSTRAINT "signature_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "signature" ADD CONSTRAINT "signature_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "group_email" ADD CONSTRAINT "group_email_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "signature_live" ADD CONSTRAINT "signature_live_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "signature_campaign" ADD CONSTRAINT "signature_campaign_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "signature_banner" ADD CONSTRAINT "signature_banner_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "sign_in_user_idx" ON "sign_in" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");
--> statement-breakpoint
CREATE UNIQUE INDEX "member_organization_user_idx" ON "member" USING btree ("organization_id","user_id");
--> statement-breakpoint
CREATE INDEX "member_userId_idx" ON "member" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "invitation_organizationId_idx" ON "invitation" USING btree ("organization_id");
--> statement-breakpoint
CREATE INDEX "invitation_email_idx" ON "invitation" USING btree ("email");
--> statement-breakpoint
CREATE UNIQUE INDEX "access_grant_email_organization_idx" ON "access_grant" USING btree ("email","organization_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "customer_name_idx" ON "customer" USING btree ("organization_id",lower(name)) WHERE deleted_at is null;
--> statement-breakpoint
CREATE INDEX "contact_customer_idx" ON "contact" USING btree ("customer_id");
--> statement-breakpoint
CREATE INDEX "change_row_idx" ON "change" USING btree ("table_name","row_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "team_name_idx" ON "team" USING btree ("organization_id",lower(name)) WHERE deleted_at is null;
--> statement-breakpoint
CREATE UNIQUE INDEX "team_user_idx" ON "team" USING btree ("organization_id","user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "transport_name_idx" ON "transport" USING btree ("organization_id",lower(name)) WHERE deleted_at is null;
--> statement-breakpoint
CREATE UNIQUE INDEX "facility_name_idx" ON "facility" USING btree ("organization_id",lower(name)) WHERE deleted_at is null;
--> statement-breakpoint
CREATE UNIQUE INDEX "place_name_idx" ON "place" USING btree ("organization_id",lower(name)) WHERE deleted_at is null;
--> statement-breakpoint
CREATE UNIQUE INDEX "organization_details_organization_idx" ON "organization_details" USING btree ("organization_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "organization_details_email_domain_idx" ON "organization_details" USING btree ("email_domain");
--> statement-breakpoint
CREATE INDEX "disclaimer_point_details_idx" ON "disclaimer_point" USING btree ("details_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "help_text_key_idx" ON "help_text" USING btree ("organization_id","key");
--> statement-breakpoint
CREATE INDEX "project_customer_day_idx" ON "project" USING btree ("organization_id","customer_id","day");
--> statement-breakpoint
CREATE INDEX "project_team_project_idx" ON "project_team" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "personnel_company_project_idx" ON "personnel_company" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "personnel_person_project_idx" ON "personnel_person" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "translation_project_idx" ON "translation" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "panel_project_idx" ON "panel" USING btree ("project_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "panel_key_idx" ON "panel" USING btree ("project_id","key") WHERE key <> '' and deleted_at is null;
--> statement-breakpoint
CREATE INDEX "photo_group_project_idx" ON "photo_group" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "photo_project_idx" ON "photo" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "stop_project_idx" ON "stop" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "item_project_idx" ON "item" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "item_attachment_project_idx" ON "item_attachment" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "time_log_day_project_idx" ON "time_log_day" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "time_log_entry_project_idx" ON "time_log_entry" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "pinned_user_idx" ON "pinned" USING btree ("organization_id","user_id");
--> statement-breakpoint
CREATE INDEX "seen_user_idx" ON "seen" USING btree ("organization_id","user_id");
--> statement-breakpoint
CREATE INDEX "activity_event_at_idx" ON "activity_event" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX "activity_event_user_idx" ON "activity_event" USING btree ("user_id","kind","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "signature_team_idx" ON "signature" USING btree ("organization_id","team_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "group_email_idx" ON "group_email" USING btree ("organization_id",lower(email)) WHERE deleted_at is null;
--> statement-breakpoint
CREATE UNIQUE INDEX "signature_live_owner_idx" ON "signature_live" USING btree ("organization_id","owner");
--> statement-breakpoint
CREATE UNIQUE INDEX "signature_live_name_idx" ON "signature_live" USING btree ("name");
--> statement-breakpoint
CREATE INDEX "signature_live_earlier_names_idx" ON "signature_live" USING gin ("earlier_names");
--> statement-breakpoint
CREATE UNIQUE INDEX "signature_campaign_default_idx" ON "signature_campaign" USING btree ("organization_id") WHERE kind = 'default' and deleted_at is null;
--> statement-breakpoint
CREATE UNIQUE INDEX "signature_banner_file_idx" ON "signature_banner" USING btree ("folder","file");
--> statement-breakpoint
CREATE UNIQUE INDEX "signature_banner_copied_idx" ON "signature_banner" USING btree ("organization_id","copied_from") WHERE copied_from is not null;
--> statement-breakpoint
CREATE POLICY "user is the acting user" ON "user" AS PERMISSIVE FOR SELECT TO "trident_app" USING (id = app.user_id());
--> statement-breakpoint
CREATE POLICY "user is in the acting organization" ON "user" AS PERMISSIVE FOR SELECT TO "trident_app" USING (exists (select 1 from public.member m where m.user_id = "user".id and m.organization_id = app.organization_id()));
--> statement-breakpoint
CREATE POLICY "user who is a Guest is read by an Admin" ON "user" AS PERMISSIVE FOR SELECT TO "trident_app" USING (app.is_guest_shown("user".id));
--> statement-breakpoint
CREATE POLICY "sign_in is read by an Admin of the acting organization" ON "sign_in" AS PERMISSIVE FOR SELECT TO "trident_app" USING ((app.claims() ->> 'role' = 'admin' or exists (select 1 from public."user" u where u.id = app.user_id() and u.is_super_admin)) and exists (select 1 from public.member m where m.user_id = "sign_in".user_id and m.organization_id = app.organization_id()) and ("sign_in".organization_id is null or "sign_in".organization_id = app.organization_id()));
--> statement-breakpoint
CREATE POLICY "sign_in of a Guest is read by an Admin" ON "sign_in" AS PERMISSIVE FOR SELECT TO "trident_app" USING (app.is_guest_shown("sign_in".user_id));
--> statement-breakpoint
CREATE POLICY "organization is the acting one" ON "organization" AS PERMISSIVE FOR SELECT TO "trident_app" USING (id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "organization name changes in the acting one" ON "organization" AS PERMISSIVE FOR UPDATE TO "trident_app" USING (id = app.organization_id()) WITH CHECK (id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "member in the acting organization" ON "member" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "member is the acting user" ON "member" AS PERMISSIVE FOR SELECT TO "trident_app" USING (user_id = app.user_id());
--> statement-breakpoint
CREATE POLICY "customer in the acting organization" ON "customer" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "contact in the acting organization" ON "contact" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "change is read in the acting organization" ON "change" AS PERMISSIVE FOR SELECT TO "trident_app" USING (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "change is added in the acting organization" ON "change" AS PERMISSIVE FOR INSERT TO "trident_app" WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "team in the acting organization" ON "team" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "transport in the acting organization" ON "transport" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "facility in the acting organization" ON "facility" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "place in the acting organization" ON "place" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "organization_details in the acting organization" ON "organization_details" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "disclaimer_point in the acting organization" ON "disclaimer_point" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "help_text in the acting organization" ON "help_text" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "project in the acting organization" ON "project" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "project_team in the acting organization" ON "project_team" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "personnel_company in the acting organization" ON "personnel_company" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "personnel_person in the acting organization" ON "personnel_person" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "translation in the acting organization" ON "translation" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "panel in the acting organization" ON "panel" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "file in the acting organization" ON "file" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "photo_group in the acting organization" ON "photo_group" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "photo in the acting organization" ON "photo" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "stop in the acting organization" ON "stop" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "item in the acting organization" ON "item" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "item_attachment in the acting organization" ON "item_attachment" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "time_log_day in the acting organization" ON "time_log_day" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "time_log_entry in the acting organization" ON "time_log_entry" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "pinned of the acting user" ON "pinned" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id() and user_id = app.user_id()) WITH CHECK (organization_id = app.organization_id() and user_id = app.user_id());
--> statement-breakpoint
CREATE POLICY "seen of the acting user" ON "seen" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id() and user_id = app.user_id()) WITH CHECK (organization_id = app.organization_id() and user_id = app.user_id());
--> statement-breakpoint
CREATE POLICY "activity_event is read by an Admin" ON "activity_event" AS PERMISSIVE FOR SELECT TO "trident_app" USING ((app.claims() ->> 'role' = 'admin' or exists (select 1 from public."user" u where u.id = app.user_id() and u.is_super_admin)) and ("activity_event".organization_id = app.organization_id() or ("activity_event".organization_id is null and ("activity_event".user_id is null or app.is_guest_shown("activity_event".user_id)))));
--> statement-breakpoint
CREATE POLICY "activity_event of the acting user" ON "activity_event" AS PERMISSIVE FOR SELECT TO "trident_app" USING ("activity_event".user_id = app.user_id() and "activity_event".organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "activity_event is added by the acting user" ON "activity_event" AS PERMISSIVE FOR INSERT TO "trident_app" WITH CHECK ("activity_event".user_id = app.user_id() and "activity_event".organization_id = app.organization_id() and "activity_event".kind in ('open', 'download'));
--> statement-breakpoint
CREATE POLICY "signature in the acting organization" ON "signature" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "group_email in the acting organization" ON "group_email" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "signature_live in the acting organization" ON "signature_live" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "signature_live read by anyone" ON "signature_live" AS PERMISSIVE FOR SELECT TO "trident_app" USING (true);
--> statement-breakpoint
CREATE POLICY "signature_campaign in the acting organization" ON "signature_campaign" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "signature_banner in the acting organization" ON "signature_banner" AS PERMISSIVE FOR ALL TO "trident_app" USING (organization_id = app.organization_id()) WITH CHECK (organization_id = app.organization_id());
--> statement-breakpoint
CREATE POLICY "signature_banner read by anyone" ON "signature_banner" AS PERMISSIVE FOR SELECT TO "trident_app" USING (true);
