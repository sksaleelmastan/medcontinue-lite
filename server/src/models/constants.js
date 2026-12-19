const VITAL_TYPES = ['bp_systolic', 'bp_diastolic', 'glucose', 'spo2', 'temperature'];
const FLAGS = ['normal', 'warning', 'critical'];
const ALERT_KINDS = ['vital', 'missed_dose'];
const ALERT_SEVERITIES = ['warning', 'critical'];
const ALERT_STATUSES = ['open', 'acknowledged', 'resolved'];

module.exports = { VITAL_TYPES, FLAGS, ALERT_KINDS, ALERT_SEVERITIES, ALERT_STATUSES };