// The app's database schema in Drizzle (ADR 0002, 0005; spec #179 "Tables"), from the `sv create` scaffold's
// Drizzle add-on. Every table is declared here (or in a file this one re-exports), so `schema.sql` and, at the end
// of the run, the one initial migration are written from it.
export * from './auth.schema';
export * from './organization.schema';
export * from './customer.schema';
export * from './change.schema';
export * from './team.schema';
export * from './transport.schema';
export * from './place.schema';
export * from './details.schema';
export * from './help.schema';
export * from './project.schema';
export * from './file.schema';
export * from './photo.schema';
export * from './trip.schema';
export * from './pinned.schema';
export * from './seen.schema';
export * from './activity.schema';
export * from './signature.schema';
export * from './group-email.schema';
export * from './signature-live.schema';
export * from './signature-campaign.schema';
export * from './signature-banner.schema';
