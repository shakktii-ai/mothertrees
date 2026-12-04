import { connectDB } from './db.js';
import { hashPassword } from './rbac.js';
import { calculateSelectionScore } from './scoring.js';
import { MAHARASHTRA_SPECIES_100 } from '../data/maharashtraSpecies100.js';
import {
  MAHARASHTRA_STATE_BOUNDARY,
  MAHARASHTRA_DISTRICTS_36,
  SAMPLE_RANGES_AND_BEATS,
} from '../data/maharashtraBoundaries.js';
import User from '../models/User.js';
import Boundary from '../models/Boundary.js';
import Species from '../models/Species.js';
import ThresholdConfig, { DEFAULT_THRESHOLDS } from '../models/ThresholdConfig.js';
import Nursery from '../models/Nursery.js';
import MotherTree from '../models/MotherTree.js';
import SeedLot from '../models/SeedLot.js';
import SeedIssue from '../models/SeedIssue.js';
import SaplingReport from '../models/SaplingReport.js';
import AuditEvent from '../models/AuditEvent.js';

export async function ensureMasterData(force = false) {
  if (!force && global._masterDataEnsured) {
    return;
  }

  await connectDB();

  if (!force) {
    const [boundaryCount, speciesCount, adminExists, thresholdExists] = await Promise.all([
      Boundary.estimatedDocumentCount(),
      Species.estimatedDocumentCount(),
      User.exists({ email: 'admin@gmail.com' }),
      ThresholdConfig.exists({ scope: 'STATE_DEFAULT', districtName: '' }),
    ]);

    if (boundaryCount >= 37 && speciesCount >= 100 && adminExists && thresholdExists) {
      global._masterDataEnsured = true;
      return;
    }
  }

  // 1. State + 36 District boundaries in a single bulkWrite roundtrip
  const boundaryOps = [
    {
      updateOne: {
        filter: { code: MAHARASHTRA_STATE_BOUNDARY.code },
        update: { $setOnInsert: MAHARASHTRA_STATE_BOUNDARY },
        upsert: true,
      },
    },
    ...MAHARASHTRA_DISTRICTS_36.map((d) => ({
      updateOne: {
        filter: { code: d.code },
        update: {
          $setOnInsert: {
            level: d.level,
            code: d.code,
            name: d.name,
            nameMr: d.nameMr,
            parentCode: d.parentCode,
            districtName: d.districtName,
            rangeName: d.rangeName,
            geometry: d.geometry,
            isSample: false,
          },
        },
        upsert: true,
      },
    })),
  ];
  await Boundary.bulkWrite(boundaryOps, { ordered: false });

  // 2. 100 Maharashtra species in a single bulkWrite roundtrip
  const speciesOps = MAHARASHTRA_SPECIES_100.map((sp) => ({
    updateOne: {
      filter: { code: sp.code },
      update: { $setOnInsert: { ...sp, isActive: true, isSample: false } },
      upsert: true,
    },
  }));
  await Species.bulkWrite(speciesOps, { ordered: false });

  // 3. Default state thresholds
  await ThresholdConfig.updateOne(
    { scope: 'STATE_DEFAULT', districtName: '' },
    { $setOnInsert: { scope: 'STATE_DEFAULT', districtName: '', ...DEFAULT_THRESHOLDS } },
    { upsert: true }
  );

  // 4. Ensure default Admin account exists (admin@gmail.com / admin123)
  const adminPrimary = await User.findOne({ email: 'admin@gmail.com' }).select('_id').lean();
  if (!adminPrimary) {
    const passwordHash = await hashPassword('admin123');
    await User.create({
      name: 'State Forest Administrator',
      email: 'admin@gmail.com',
      passwordHash,
      mobile: '9822000001',
      role: 'ADMIN',
      status: 'APPROVED',
      jurisdiction: { state: 'Maharashtra', district: '', range: '', beat: '' },
      approvedAt: new Date(),
      isSample: false,
    });
  }

  global._masterDataEnsured = true;
}

export async function seedFullDemoData() {
  await ensureMasterData();

  for (const rb of SAMPLE_RANGES_AND_BEATS) {
    await Boundary.updateOne({ code: rb.code }, { $setOnInsert: rb }, { upsert: true });
  }

  const demoPasswordHash = await hashPassword('Forest@123');
  const demoUsers = [
    {
      name: 'Dr. Rajesh Deshmukh (DCF)',
      email: 'dcf.gadchiroli@mahaforest.gov.in',
      mobile: '9822000002',
      role: 'DCF',
      status: 'APPROVED',
      jurisdiction: { state: 'Maharashtra', district: 'Gadchiroli', range: '', beat: '' },
    },
    {
      name: 'Sunita Kulkarni (ACF)',
      email: 'acf.gadchiroli@mahaforest.gov.in',
      mobile: '9822000003',
      role: 'ACF',
      status: 'APPROVED',
      jurisdiction: { state: 'Maharashtra', district: 'Gadchiroli', range: '', beat: '' },
    },
    {
      name: 'Vikram Patil (RFO)',
      email: 'rfo.allapalli@mahaforest.gov.in',
      mobile: '9822000004',
      role: 'RFO',
      status: 'APPROVED',
      jurisdiction: { state: 'Maharashtra', district: 'Gadchiroli', range: 'Allapalli', beat: '' },
    },
    {
      name: 'Prakash Jadhav (Forester)',
      email: 'forester.allapalli@mahaforest.gov.in',
      mobile: '9822000005',
      role: 'FORESTER',
      status: 'APPROVED',
      jurisdiction: { state: 'Maharashtra', district: 'Gadchiroli', range: 'Allapalli', beat: 'Allapalli North' },
    },
    {
      name: 'Mahesh Madavi (Beat Guard)',
      email: 'guard.allapalli@mahaforest.gov.in',
      mobile: '9822000006',
      role: 'BEAT_GUARD',
      status: 'APPROVED',
      jurisdiction: { state: 'Maharashtra', district: 'Gadchiroli', range: 'Allapalli', beat: 'Allapalli North' },
    },
    {
      name: 'Sneha Pawar (Pending Beat Guard)',
      email: 'pending.guard@mahaforest.gov.in',
      mobile: '9822000007',
      role: 'BEAT_GUARD',
      status: 'PENDING',
      jurisdiction: { state: 'Maharashtra', district: 'Gadchiroli', range: 'Allapalli', beat: 'Allapalli North' },
    },
    {
      name: 'Amol Shinde (DCF Pune)',
      email: 'dcf.pune@mahaforest.gov.in',
      mobile: '9822000008',
      role: 'DCF',
      status: 'APPROVED',
      jurisdiction: { state: 'Maharashtra', district: 'Pune', range: '', beat: '' },
    },
  ];

  const userMap = {};
  for (const u of demoUsers) {
    const existing = await User.findOne({ email: u.email });
    if (existing) {
      userMap[u.email] = existing;
    } else {
      userMap[u.email] = await User.create({
        ...u,
        passwordHash: demoPasswordHash,
        approvedAt: u.status === 'APPROVED' ? new Date() : null,
        isSample: true,
      });
    }
  }

  // Sample nurseries
  const nurseriesData = [
    {
      name: 'Allapalli Central Nursery',
      code: 'NUR-GAD-01',
      district: 'Gadchiroli',
      range: 'Allapalli',
      location: { type: 'Point', coordinates: [80.025, 19.425] },
      capacitySaplings: 150000,
      contactPerson: 'R. Meshram',
      contactMobile: '9422112233',
      isSample: true,
    },
    {
      name: 'Moharli Eco Nursery',
      code: 'NUR-CHA-01',
      district: 'Chandrapur',
      range: 'Moharli',
      location: { type: 'Point', coordinates: [79.315, 20.175] },
      capacitySaplings: 90000,
      contactPerson: 'S. Bobade',
      contactMobile: '9422112244',
      isSample: true,
    },
    {
      name: 'Paud Sahyadri Nursery',
      code: 'NUR-PUN-01',
      district: 'Pune',
      range: 'Paud',
      location: { type: 'Point', coordinates: [73.61, 18.525] },
      capacitySaplings: 120000,
      contactPerson: 'K. Bhosale',
      contactMobile: '9422112255',
      isSample: true,
    },
  ];

  const nurseryMap = {};
  for (const n of nurseriesData) {
    const existing = await Nursery.findOne({ code: n.code });
    nurseryMap[n.code] = existing || (await Nursery.create(n));
  }

  // Sample trees if none exist
  const existingTrees = await MotherTree.countDocuments({ isSample: true });
  if (existingTrees === 0) {
    const teak = await Species.findOne({ code: 'MH-SP001' });
    const ain = await Species.findOne({ code: 'MH-SP002' });
    const hirda = await Species.findOne({ code: 'MH-SP005' });
    const mahua = await Species.findOne({ code: 'MH-SP011' });

    const guard = userMap['guard.allapalli@mahaforest.gov.in'];
    const forester = userMap['forester.allapalli@mahaforest.gov.in'];
    const rfo = userMap['rfo.allapalli@mahaforest.gov.in'];
    const dcf = userMap['dcf.gadchiroli@mahaforest.gov.in'];
    const dcfPune = userMap['dcf.pune@mahaforest.gov.in'];

    const sampleCompTrees = [
      { heightM: 22, gbhCm: 145, distanceM: 24 },
      { heightM: 21, gbhCm: 140, distanceM: 32 },
      { heightM: 23, gbhCm: 150, distanceM: 41 },
    ];
    const measurements = { heightM: 29, gbhCm: 205, clearBoleM: 15, approxAgeYrs: 65 };
    const ratings = { stemStraightness: 2, branchingCrown: 2, health: 2, seedBearing: 2 };
    const scoreObj = calculateSelectionScore({
      measurements,
      comparisonTrees: sampleCompTrees,
      ratings,
    });

    const tree1 = await MotherTree.create({
      treeCode: 'MH-GAD-2026-0001',
      speciesId: teak._id,
      taggerId: guard._id,
      status: 'APPROVED',
      location: { type: 'Point', coordinates: [80.032, 19.442] },
      deviceGps: { lat: 19.442, lng: 80.032, accuracyM: 6 },
      exifGps: { lat: 19.442, lng: 80.032 },
      assignedDistrict: 'Gadchiroli',
      assignedRange: 'Allapalli',
      assignedBeat: 'Allapalli North',
      declaredRange: 'Allapalli',
      declaredBeat: 'Allapalli North',
      compartment: 'C-114',
      physicalTagNo: 'ALP-PT-001',
      locality: 'Glory of Allapalli Plot',
      measurements,
      comparisonTrees: sampleCompTrees,
      ratings,
      originalScore: scoreObj,
      photos: [
        {
          url: 'https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg',
          capturedAt: new Date(Date.now() - 45 * 86400000),
          exifMeta: { lat: 19.442, lng: 80.032, make: 'Demo', model: 'FieldCam' },
        },
      ],
      verification: {
        verifierId: rfo._id,
        verifiedAt: new Date(Date.now() - 40 * 86400000),
        verifierGps: { lat: 19.4421, lng: 80.0321, accuracyM: 8 },
        note: 'Excellent clean bole and superior crown verified on site.',
      },
      approval: {
        approverId: dcf._id,
        approvedAt: new Date(Date.now() - 35 * 86400000),
        decision: 'APPROVED',
        reason: 'Approved as Grade-A Plus Tree for Gadchiroli seed bank.',
      },
      isSample: true,
    });

    const tree2 = await MotherTree.create({
      treeCode: 'MH-GAD-2026-0002',
      speciesId: mahua._id,
      taggerId: forester._id,
      status: 'APPROVED',
      location: { type: 'Point', coordinates: [80.045, 19.458] },
      deviceGps: { lat: 19.458, lng: 80.045, accuracyM: 9 },
      assignedDistrict: 'Gadchiroli',
      assignedRange: 'Allapalli',
      assignedBeat: 'Allapalli North',
      declaredRange: 'Allapalli',
      declaredBeat: 'Allapalli North',
      compartment: 'C-118',
      physicalTagNo: 'ALP-PT-002',
      locality: 'Kamlapur Road',
      measurements: { heightM: 25, gbhCm: 195, clearBoleM: 11, approxAgeYrs: 55 },
      comparisonTrees: sampleCompTrees,
      ratings: { stemStraightness: 2, branchingCrown: 2, health: 2, seedBearing: 1 },
      originalScore: calculateSelectionScore({
        measurements: { heightM: 25, gbhCm: 195, clearBoleM: 11 },
        comparisonTrees: sampleCompTrees,
        ratings: { stemStraightness: 2, branchingCrown: 2, health: 2, seedBearing: 1 },
      }),
      verification: {
        verifierId: rfo._id,
        verifiedAt: new Date(Date.now() - 28 * 86400000),
        verifierGps: { lat: 19.458, lng: 80.045, accuracyM: 7 },
        note: 'Healthy Mahua mother tree.',
      },
      approval: {
        approverId: dcf._id,
        approvedAt: new Date(Date.now() - 25 * 86400000),
        decision: 'APPROVED',
        reason: 'Approved for seasonal Mahua seed sourcing.',
      },
      isSample: true,
    });

    await MotherTree.create({
      treeCode: 'MH-GAD-2026-0003',
      speciesId: ain._id,
      taggerId: guard._id,
      status: 'VERIFIED',
      location: { type: 'Point', coordinates: [80.015, 19.435] },
      deviceGps: { lat: 19.435, lng: 80.015, accuracyM: 11 },
      assignedDistrict: 'Gadchiroli',
      assignedRange: 'Allapalli',
      assignedBeat: 'Allapalli North',
      declaredRange: 'Allapalli',
      declaredBeat: 'Allapalli North',
      compartment: 'C-120',
      physicalTagNo: 'ALP-C-003',
      locality: 'Markanda Nala',
      measurements: { heightM: 27, gbhCm: 185, clearBoleM: 13, approxAgeYrs: 50 },
      comparisonTrees: sampleCompTrees,
      ratings: { stemStraightness: 2, branchingCrown: 1, health: 2, seedBearing: 2 },
      originalScore: calculateSelectionScore({
        measurements: { heightM: 27, gbhCm: 185, clearBoleM: 13 },
        comparisonTrees: sampleCompTrees,
        ratings: { stemStraightness: 2, branchingCrown: 1, health: 2, seedBearing: 2 },
      }),
      verification: {
        verifierId: rfo._id,
        verifiedAt: new Date(Date.now() - 18 * 86400000),
        verifierGps: { lat: 19.435, lng: 80.015, accuracyM: 10 },
        note: 'Verified in field; forwarded to DCF.',
      },
      isSample: true,
    });

    await MotherTree.create({
      treeCode: 'MH-GAD-2026-0004',
      speciesId: hirda._id,
      taggerId: forester._id,
      status: 'TAGGED',
      location: { type: 'Point', coordinates: [80.038, 19.449] },
      deviceGps: { lat: 19.449, lng: 80.038, accuracyM: 12 },
      assignedDistrict: 'Gadchiroli',
      assignedRange: 'Allapalli',
      assignedBeat: 'Allapalli North',
      declaredRange: 'Allapalli',
      declaredBeat: 'Allapalli North',
      compartment: 'C-122',
      physicalTagNo: 'ALP-T-004',
      locality: 'Bhamragad Ridge',
      measurements: { heightM: 24, gbhCm: 170, clearBoleM: 10, approxAgeYrs: 42 },
      comparisonTrees: sampleCompTrees,
      ratings: { stemStraightness: 1, branchingCrown: 2, health: 2, seedBearing: 2 },
      originalScore: calculateSelectionScore({
        measurements: { heightM: 24, gbhCm: 170, clearBoleM: 10 },
        comparisonTrees: sampleCompTrees,
        ratings: { stemStraightness: 1, branchingCrown: 2, health: 2, seedBearing: 2 },
      }),
      isSample: true,
    });

    await MotherTree.create({
      treeCode: 'MH-PUN-2026-0001',
      speciesId: hirda._id,
      taggerId: dcfPune._id,
      status: 'APPROVED',
      location: { type: 'Point', coordinates: [73.55, 18.51] },
      deviceGps: { lat: 18.51, lng: 73.55, accuracyM: 8 },
      assignedDistrict: 'Pune',
      assignedRange: 'Paud',
      assignedBeat: 'Mulshi Beat',
      declaredRange: 'Paud',
      declaredBeat: 'Mulshi Beat',
      compartment: 'P-42',
      physicalTagNo: 'PAU-PT-001',
      locality: 'Tamhini Ghat Crest',
      measurements,
      comparisonTrees: sampleCompTrees,
      ratings,
      originalScore: scoreObj,
      approval: {
        approverId: dcfPune._id,
        approvedAt: new Date(Date.now() - 20 * 86400000),
        decision: 'APPROVED',
        reason: 'Western Ghats superior Hirda Plus Tree.',
      },
      isSample: true,
    });

    // Seed lots (one normal Teak lot, one short-viability Mahua lot > 30d to demonstrate flag)
    const lot1 = await SeedLot.create({
      lotCode: 'LOT-GAD-2026-001',
      treeId: tree1._id,
      speciesId: teak._id,
      collectorId: guard._id,
      collectionDate: new Date(Date.now() - 20 * 86400000),
      outOfSeasonFlag: false,
      cleanWeightKg: 25,
      sample100gSeedCount: 165,
      purityPct: 92,
      estimatedSeeds: 25 * 165 * 10,
      germinationPct: 74,
      germinationDate: new Date(Date.now() - 5 * 86400000),
      viableSeeds: Math.round(25 * 165 * 10 * 0.74),
      storeLocation: 'Allapalli Seed Bank A1',
      districtName: 'Gadchiroli',
      rangeName: 'Allapalli',
      issuedWeightKg: 10,
      remainingWeightKg: 15,
      isSample: true,
    });

    await SeedLot.create({
      lotCode: 'LOT-GAD-2026-002',
      treeId: tree2._id,
      speciesId: mahua._id,
      collectorId: forester._id,
      collectionDate: new Date(Date.now() - 36 * 86400000),
      outOfSeasonFlag: true,
      cleanWeightKg: 18,
      sample100gSeedCount: 45,
      purityPct: 88,
      estimatedSeeds: 18 * 45 * 10,
      germinationPct: null,
      germinationDate: null,
      viableSeeds: null,
      storeLocation: 'Allapalli Cold Store',
      districtName: 'Gadchiroli',
      rangeName: 'Allapalli',
      issuedWeightKg: 0,
      remainingWeightKg: 18,
      isSample: true,
    });

    // Seed Issue & Sapling Reports
    const issue1 = await SeedIssue.create({
      issueCode: 'ISS-GAD-2026-001',
      seedLotId: lot1._id,
      nurseryId: nurseryMap['NUR-GAD-01']._id,
      issuedBy: rfo._id,
      issueDate: new Date(Date.now() - 12 * 86400000),
      quantityKg: 10,
      indentRefNo: 'IND/ALP/2026/104',
      districtName: 'Gadchiroli',
      rangeName: 'Allapalli',
      latestSaplingCount: 11400,
      latestSaplingAsOn: new Date(Date.now() - 2 * 86400000),
      remarks: 'Monsoon 2027 Teak bed preparation',
      isSample: true,
    });

    await SaplingReport.create([
      {
        seedIssueId: issue1._id,
        reportedBy: guard._id,
        asOnDate: new Date(Date.now() - 6 * 86400000),
        saplingsRaised: 8200,
        notes: 'Initial germination bed count',
        revisionNumber: 1,
        isSample: true,
      },
      {
        seedIssueId: issue1._id,
        reportedBy: forester._id,
        asOnDate: new Date(Date.now() - 2 * 86400000),
        saplingsRaised: 11400,
        notes: 'Updated polybag pricking count',
        revisionNumber: 2,
        isSample: true,
      },
    ]);

    await AuditEvent.create({
      entityType: 'SYSTEM',
      action: 'DEMO_DATA_SEEDED',
      actorName: 'System Seed',
      actorRole: 'ADMIN',
      note: 'Seeded Maharashtra 36 districts, 100 native species, and demo traceability chain.',
    });
  }

  return { ok: true };
}

export async function clearAllSampleData(actor) {
  await connectDB();
  const results = await Promise.all([
    SaplingReport.deleteMany({ isSample: true }),
    SeedIssue.deleteMany({ isSample: true }),
    SeedLot.deleteMany({ isSample: true }),
    MotherTree.deleteMany({ isSample: true }),
    Nursery.deleteMany({ isSample: true }),
    Boundary.deleteMany({ isSample: true }),
    User.deleteMany({ isSample: true }),
  ]);

  await AuditEvent.create({
    entityType: 'SYSTEM',
    action: 'SAMPLE_DATA_CLEARED',
    actorId: actor?._id || null,
    actorName: actor?.name || 'Administrator',
    actorRole: actor?.role || 'ADMIN',
    note: 'All sample/demo records removed by administrator.',
  });

  return results.reduce((sum, r) => sum + (r.deletedCount || 0), 0);
}
