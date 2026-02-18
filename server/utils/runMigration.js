#!/usr/bin/env node

const MigrationService = require('./migrationService');

/**
 * CLI script to run data migration
 * Usage:
 *   node runMigration.js --dry-run  # Validate without writing files
 *   node runMigration.js            # Run actual migration
 */
async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');

  console.log('═══════════════════════════════════════════════════════');
  console.log('  TALOS VMS - Data Migration Utility');
  console.log('═══════════════════════════════════════════════════════');
  console.log();

  const migration = new MigrationService();

  try {
    const result = await migration.migrate(dryRun);

    console.log();
    console.log('═══════════════════════════════════════════════════════');
    console.log('  Migration Summary');
    console.log('═══════════════════════════════════════════════════════');
    console.log(`Mode: ${dryRun ? 'DRY RUN' : 'LIVE'}`);
    console.log();
    console.log('Records created:');
    console.log(`  - Locations:  ${result.counts.locations}`);
    console.log(`  - Checklists: ${result.counts.checklists}`);
    console.log(`  - Routes:     ${result.counts.routes}`);
    console.log(`  - Executions: ${result.counts.executions}`);
    console.log(`  - Incidents:  ${result.counts.incidents}`);
    console.log();

    if (result.validation.valid) {
      console.log('✓ Data validation: PASSED');
    } else {
      console.log('✗ Data validation: FAILED');
      console.log('Errors:', result.validation.errors);
    }

    console.log();

    if (dryRun) {
      console.log('This was a dry run. No files were modified.');
      console.log('Run without --dry-run to perform actual migration.');
    } else {
      console.log('✓ Migration completed successfully!');
      console.log();
      console.log('Files created:');
      console.log('  - server/data/locations.json');
      console.log('  - server/data/checklists.json');
      console.log('  - server/data/routes.json');
      console.log('  - server/data/executions.json');
      console.log('  - server/data/incidents.json');
      console.log('  - server/data/schedules.json');
      console.log();
      console.log('Backup created:');
      console.log('  - server/data/patrols.backup.json');
    }

    console.log('═══════════════════════════════════════════════════════');
    process.exit(0);

  } catch (error) {
    console.error();
    console.error('═══════════════════════════════════════════════════════');
    console.error('  Migration Failed');
    console.error('═══════════════════════════════════════════════════════');
    console.error('Error:', error.message);
    console.error();
    console.error('Stack trace:', error.stack);
    console.error('═══════════════════════════════════════════════════════');
    process.exit(1);
  }
}

main();
