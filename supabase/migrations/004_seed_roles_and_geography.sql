-- =============================================================================
-- EventForce: 004_seed_roles_and_geography.sql
-- 10-tier RBAC roles/permissions + Global countries + All 47 Kenyan Counties
-- =============================================================================

INSERT INTO roles (slug, name, hierarchy_level, description) VALUES
  ('platform_super_admin', 'Platform Super Administrator', 1, 'Full platform governance across all organisations and system config'),
  ('organisation_admin', 'Organisation Administrator', 2, 'Full control over own organisation, capacity, events, staff, and finance'),
  ('national_coordinator', 'National Coordinator', 3, 'Coordinates national mobilisation campaigns and regional leads'),
  ('regional_coordinator', 'Regional Coordinator', 4, 'Oversees multi-county/state regional mobilisation and reporting'),
  ('county_coordinator', 'County Coordinator', 5, 'Manages county/district targets, teams, and communications'),
  ('constituency_coordinator', 'Constituency Coordinator', 6, 'Manages constituency/sub-district operations and ward coordinators'),
  ('ward_coordinator', 'Ward Coordinator', 7, 'Leads ward/locality outreach, bulk lists, and local check-in teams'),
  ('team_leader', 'Team Leader', 8, 'Supervises assigned field volunteers and check-in desks'),
  ('volunteer', 'Volunteer', 9, 'Executes QR check-in, field registration assistance, and outreach'),
  ('participant', 'Participant', 10, 'Registered event participant accessing passes and announcements')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO permissions (code, module, description) VALUES
  ('platform.manage', 'system', 'Manage multiple organisations and global platform settings'),
  ('organisation.manage', 'organisations', 'Update organisation profile and settings'),
  ('events.read', 'events', 'View organisation events'),
  ('events.write', 'events', 'Create, edit, publish events and schedules'),
  ('capacity.read', 'capacity', 'View participant capacity metrics'),
  ('capacity.expand', 'capacity', 'Expand participant capacity (+10, +25, +50, +100, custom)'),
  ('participants.read', 'participants', 'View participant PII and registration records'),
  ('participants.write', 'participants', 'Add, edit, confirm, or cancel participants'),
  ('participants.import', 'bulk_imports', 'Upload Excel/CSV files and run bulk imports'),
  ('participants.export', 'reports', 'Export participant databases to Excel/CSV'),
  ('geography.read', 'geography', 'View geographic mobilisation analytics'),
  ('staff.manage', 'coordinators', 'Assign coordinators, employees, and role scopes'),
  ('volunteers.manage', 'volunteers', 'Manage volunteer rosters and field shifts'),
  ('attendance.scan', 'attendance', 'Scan QR codes and check participants in/out'),
  ('communications.send', 'communications', 'Send WhatsApp, SMS, and email campaigns'),
  ('finance.read', 'finance', 'View budgets, expenses, payments, and sponsors'),
  ('finance.write', 'finance', 'Manage budgets, payments, and sponsor records'),
  ('audit.read', 'security', 'Inspect immutable security and audit logs')
ON CONFLICT (code) DO NOTHING;

-- Grant full org permissions to organisation_admin and platform_super_admin
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.slug IN ('platform_super_admin', 'organisation_admin')
ON CONFLICT DO NOTHING;

-- Grant operational permissions to coordinators
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'events.read', 'events.write', 'capacity.read', 'participants.read', 'participants.write',
  'participants.import', 'geography.read', 'volunteers.manage', 'attendance.scan', 'communications.send'
)
WHERE r.slug IN ('national_coordinator', 'regional_coordinator', 'county_coordinator')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'events.read', 'capacity.read', 'participants.read', 'participants.write',
  'geography.read', 'volunteers.manage', 'attendance.scan', 'communications.send'
)
WHERE r.slug IN ('constituency_coordinator', 'ward_coordinator', 'team_leader')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('events.read', 'attendance.scan')
WHERE r.slug = 'volunteer'
ON CONFLICT DO NOTHING;

-- Countries with localized administrative hierarchy labels
INSERT INTO countries (iso_code, name, calling_code, region_label, county_label, constituency_label, ward_label) VALUES
  ('KE', 'Kenya', '+254', 'Region', 'County', 'Constituency', 'Ward'),
  ('UG', 'Uganda', '+256', 'Region', 'District', 'Constituency', 'Sub-county / Parish'),
  ('TZ', 'Tanzania', '+255', 'Zone', 'Region', 'District / Constituency', 'Ward'),
  ('RW', 'Rwanda', '+250', 'Province', 'District', 'Sector', 'Cell'),
  ('NG', 'Nigeria', '+234', 'Geopolitical Zone', 'State', 'LGA / Constituency', 'Ward'),
  ('ZA', 'South Africa', '+27', 'Region', 'Province', 'Municipality', 'Ward'),
  ('GB', 'United Kingdom', '+44', 'Nation / Region', 'County / Council', 'Parliamentary Constituency', 'Ward'),
  ('US', 'United States', '+1', 'Region', 'State', 'County / Congressional District', 'Precinct / Locality'),
  ('IN', 'India', '+91', 'Zone', 'State / UT', 'District / Constituency', 'Ward / Tehsil'),
  ('DE', 'Germany', '+49', 'Region', 'Federal State (Bundesland)', 'District (Kreis)', 'Municipality (Gemeinde)')
ON CONFLICT (iso_code) DO NOTHING;

-- Kenya Regions
INSERT INTO administrative_regions (country_id, code, name)
SELECT c.id, r.code, r.name
FROM countries c,
(VALUES
  ('NBO', 'Nairobi'),
  ('CEN', 'Central'),
  ('CST', 'Coast'),
  ('EST', 'Eastern'),
  ('NEP', 'North Eastern'),
  ('NYZ', 'Nyanza'),
  ('RFT', 'Rift Valley'),
  ('WST', 'Western')
) AS r(code, name)
WHERE c.iso_code = 'KE'
ON CONFLICT (country_id, code) DO NOTHING;

-- All 47 Kenyan Counties (Codes 001 to 047)
INSERT INTO counties (country_id, region_id, code, name, target_participants)
SELECT c.id, ar.id, k.code, k.name, k.target
FROM countries c
JOIN (VALUES
  ('001', 'Mombasa', 'CST', 450),
  ('002', 'Kwale', 'CST', 220),
  ('003', 'Kilifi', 'CST', 300),
  ('004', 'Tana River', 'CST', 150),
  ('005', 'Lamu', 'CST', 120),
  ('006', 'Taita-Taveta', 'CST', 180),
  ('007', 'Garissa', 'NEP', 200),
  ('008', 'Wajir', 'NEP', 180),
  ('009', 'Mandera', 'NEP', 180),
  ('010', 'Marsabit', 'EST', 150),
  ('011', 'Isiolo', 'EST', 140),
  ('012', 'Meru', 'EST', 360),
  ('013', 'Tharaka-Nithi', 'EST', 180),
  ('014', 'Embu', 'EST', 220),
  ('015', 'Kitui', 'EST', 280),
  ('016', 'Machakos', 'EST', 340),
  ('017', 'Makueni', 'EST', 260),
  ('018', 'Nyandarua', 'CEN', 210),
  ('019', 'Nyeri', 'CEN', 280),
  ('020', 'Kirinyaga', 'CEN', 220),
  ('021', 'Murang''a', 'CEN', 290),
  ('022', 'Kiambu', 'CEN', 480),
  ('023', 'Turkana', 'RFT', 200),
  ('024', 'West Pokot', 'RFT', 170),
  ('025', 'Samburu', 'RFT', 140),
  ('026', 'Trans Nzoia', 'RFT', 260),
  ('027', 'Uasin Gishu', 'RFT', 380),
  ('028', 'Elgeyo-Marakwet', 'RFT', 180),
  ('029', 'Nandi', 'RFT', 240),
  ('030', 'Baringo', 'RFT', 200),
  ('031', 'Laikipia', 'RFT', 210),
  ('032', 'Nakuru', 'RFT', 460),
  ('033', 'Narok', 'RFT', 230),
  ('034', 'Kajiado', 'RFT', 310),
  ('035', 'Kericho', 'RFT', 260),
  ('036', 'Bomet', 'RFT', 240),
  ('037', 'Kakamega', 'WST', 400),
  ('038', 'Vihiga', 'WST', 200),
  ('039', 'Bungoma', 'WST', 340),
  ('040', 'Busia', 'WST', 220),
  ('041', 'Siaya', 'NYZ', 260),
  ('042', 'Kisumu', 'NYZ', 420),
  ('043', 'Homa Bay', 'NYZ', 270),
  ('044', 'Migori', 'NYZ', 250),
  ('045', 'Kisii', 'NYZ', 320),
  ('046', 'Nyamira', 'NYZ', 210),
  ('047', 'Nairobi', 'NBO', 800)
) AS k(code, name, region_code, target) ON TRUE
JOIN administrative_regions ar ON ar.country_id = c.id AND ar.code = k.region_code
WHERE c.iso_code = 'KE'
ON CONFLICT (country_id, code) DO NOTHING;
