export type CertificationBody = 'AAPM' | 'GAFM';

export type CertificationTier = 'CHARTERED' | 'CERTIFIED' | 'ACCREDITED' | 'REGISTERED' | 'MASTER';

export type CatalogCertification = {
  slug: string;
  code: string;
  title: string;
  shortTitle: string;
  body: CertificationBody;
  tier: CertificationTier;
  priceZar: number;
  priceUsd: number;
  durationDays: number;
  cpdPoints: number;
  summary: string;
  examNote: string;
};

function slugify(code: string, title: string) {
  return `${code}-${title}`
    .toLowerCase()
    .replace(/[®™]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function entry(
  body: CertificationBody,
  tier: CertificationTier,
  code: string,
  title: string,
  summary: string,
  // Prices are admin-managed in the LMS (defaults stay 0 until set)
  _priceZar = 0,
  _priceUsd = 0
): CatalogCertification {
  return {
    slug: slugify(code, title),
    code: `${body}-${code}`.replace(/\s+/g, ''),
    title,
    shortTitle: title,
    body,
    tier,
    priceZar: 0,
    priceUsd: 0,
    durationDays: tier === 'MASTER' || tier === 'CHARTERED' ? 90 : 60,
    cpdPoints: tier === 'MASTER' ? 40 : tier === 'CHARTERED' ? 30 : 20,
    summary,
    examNote:
      'Examination typically comprises objective questions with a 70% pass mark. SADI provides study guidance; board designation is issued upon successful completion and membership requirements.',
  };
}

/** Full SADI-listed designations mapped to AAPM (project/ops) or GAFM (finance/management). */
export const CERTIFICATIONS_CATALOG: CatalogCertification[] = [
  // ——— AAPM (Project / Engineering / Ops) ———
  entry('AAPM', 'MASTER', 'MPM', 'Master Project Manager® (MPM)', 'Flagship AAPM board designation for experienced project leaders.', 18500, 1150),
  entry('AAPM', 'CERTIFIED', 'CIPM', 'Certified International Project Manager® (CIPM®)', 'International project management credential for cross-border delivery.', 14500, 900),
  entry('AAPM', 'CHARTERED', 'ChPM', 'Chartered Accredited Project Manager® (ChPM)', 'Chartered project management status for senior practitioners.', 16500, 1020),
  entry('AAPM', 'CERTIFIED', 'CPRM', 'Certified Project Risk Manager™ (CPRM)', 'Project risk identification, assessment, and control.', 13500, 850),
  entry('AAPM', 'CERTIFIED', 'CPPM', 'Certified Project Portfolio Manager™ (CPPM)', 'Portfolio prioritisation and benefits realisation.', 14500, 900),
  entry('AAPM', 'CERTIFIED', 'CPE', 'Certified Planning Engineer™ (CPE)', 'Planning, scheduling, and programme controls.', 12500, 780),
  entry('AAPM', 'CHARTERED', 'ChCPE', 'Chartered Planning Engineer® (CPE)', 'Chartered pathway for planning engineers.', 15500, 960),
  entry('AAPM', 'CERTIFIED', 'CSCM', 'Certified Supply Chain Management™ (CSCM)', 'End-to-end supply chain and logistics management.', 13500, 850),
  entry('AAPM', 'CERTIFIED', 'COGPM', 'Certified Oil and Gas Project Manager™ (COG-PM)', 'Oil & gas project delivery standards.', 15500, 960),
  entry('AAPM', 'CERTIFIED', 'CPCM', 'Certified Project Cost Manager™ (CPCM)', 'Cost estimating, control, and earned value.', 13500, 850),
  entry('AAPM', 'CERTIFIED', 'CSP', 'Certified Scheduling Professional™ (CSP)', 'Critical path and schedule integrity.', 12500, 780),
  entry('AAPM', 'CERTIFIED', 'CQP', 'Certified Quality Planner™ (CQP)', 'Quality planning in projects and operations.', 12500, 780),
  entry('AAPM', 'CERTIFIED', 'CMCA', 'Certified Master Contract Administrator™ (CMCA)', 'Contract administration and claims.', 13500, 850),
  entry('AAPM', 'CERTIFIED', 'PME', 'Certified Project Manager E-Business™ (PME)', 'Digital / e-business project leadership.', 13500, 850),
  entry('AAPM', 'CHARTERED', 'CAPM', 'Chartered Agile Project Manager™ (CAPM)', 'Agile delivery leadership at chartered level.', 15500, 960),
  entry('AAPM', 'ACCREDITED', 'AAPM-Agile', 'Accredited Agile Project Manager™ (AAPM)', 'Accredited agile project management pathway.', 13500, 850),
  entry('AAPM', 'ACCREDITED', 'ASCP', 'Accredited Supply Chain Professional™ (ASCP)', 'Accredited supply chain professional credential.', 13500, 850),
  entry('AAPM', 'CHARTERED', 'ChPE-Prod', 'Chartered Production Engineer™ (Ch.PE)', 'Production engineering professional designation.', 15500, 960),
  entry('AAPM', 'CHARTERED', 'ChPE-Proj', 'Chartered Project Engineer™ (Ch.PE)', 'Project engineering board designation.', 15500, 960),
  entry('AAPM', 'CHARTERED', 'ChTE', 'Chartered Test Engineer™ (Ch.TE)', 'Test engineering professional pathway.', 14500, 900),
  entry('AAPM', 'CHARTERED', 'ChCost', 'Chartered Cost Engineer', 'Cost engineering at chartered level.', 15500, 960),
  entry('AAPM', 'CHARTERED', 'ChPA', 'Chartered Procurement Analyst™ (ChPA)', 'Procurement analysis and sourcing governance.', 14500, 900),
  entry('AAPM', 'MASTER', 'MEMP', 'Master Engineering Management Professional™ (MEMP)', 'Master-level engineering management.', 18500, 1150),
  entry('AAPM', 'MASTER', 'MCM', 'Master Contract Manager™ (MCM)', 'Master contract management designation.', 17500, 1080),
  entry('AAPM', 'MASTER', 'MPP', 'Master Project Planner™ (MPP)', 'Master planning & controls designation.', 17500, 1080),
  entry('AAPM', 'MASTER', 'MQM', 'Master Quality Manager™ (MQM)', 'Master quality management designation.', 17500, 1080),
  entry('AAPM', 'MASTER', 'MCPM', 'Master Construction Project Manager™ (MCPM)', 'Construction project leadership at master level.', 18500, 1150),
  entry('AAPM', 'REGISTERED', 'RFM', 'Registered Facilities Manager™ (RFM)', 'Facilities management registration pathway.', 11500, 720),
  entry('AAPM', 'CERTIFIED', 'CITSM', 'Certified in Information Technology Service Management™ (CITSM)', 'IT service management practices.', 13500, 850),
  entry('AAPM', 'CERTIFIED', 'CIISM', 'Certified International Information Security Manager™ (CIISM)', 'Information security management.', 14500, 900),
  entry('AAPM', 'CERTIFIED', 'CCA', 'Certified Change Analyst™ (CCA)', 'Organisational change analysis.', 12500, 780),

  // ——— GAFM (Finance / Risk / HR / Management) ———
  entry('GAFM', 'CHARTERED', 'ChRMP', 'Chartered Risk Manager Professional™ (ChRMP)', 'Enterprise risk management board designation.', 16500, 1020),
  entry('GAFM', 'CHARTERED', 'ChFD', 'Chartered Financial Director™ (ChFD)', 'Board-level financial director credential.', 17500, 1080),
  entry('GAFM', 'ACCREDITED', 'AFA', 'Accredited Financial Analyst® (AFA)', 'Financial analysis standards credential.', 14500, 900),
  entry('GAFM', 'MASTER', 'MFP', 'Master Financial Planner® (MFP)', 'Master financial planning designation.', 18500, 1150),
  entry('GAFM', 'MASTER', 'MFintech', 'Master Certified Fintech Professional™ (MFP)', 'Fintech leadership at master level.', 18500, 1150),
  entry('GAFM', 'CERTIFIED', 'CCP', 'Certified Compliance Professional™ (CCP)', 'Regulatory compliance professional pathway.', 13500, 850),
  entry('GAFM', 'CERTIFIED', 'CORM', 'Certified Operational Risk Manager™ (CORM)', 'Operational risk frameworks and controls.', 14500, 900),
  entry('GAFM', 'CERTIFIED', 'CCWM', 'Certified Crypto Wealth Manager™ (CCWM)', 'Digital asset and crypto wealth management.', 14500, 900),
  entry('GAFM', 'ACCREDITED', 'AIM', 'Accredited Investment Manager™ (AIM)', 'Investment management accreditation.', 14500, 900),
  entry('GAFM', 'ACCREDITED', 'ABBM', 'Accredited Bank Branch Manager™ (ABBM)', 'Retail / branch banking leadership.', 13500, 850),
  entry('GAFM', 'CERTIFIED', 'CRMO', 'Certified Risk Management Officer™ (CRMO)', 'Risk officer professional credential.', 13500, 850),
  entry('GAFM', 'CHARTERED', 'CCIP', 'Chartered Certified Insurance Professional (CCIP)', 'Insurance professional chartered pathway.', 15500, 960),
  entry('GAFM', 'REGISTERED', 'RFA', 'Registered Financial Analyst™ (RFA)', 'Registered financial analyst pathway.', 12500, 780),
  entry('GAFM', 'CERTIFIED', 'CBAP', 'Certified Business Analytics Professional™ (CBAP)', 'Business analytics for decision support.', 13500, 850),
  entry('GAFM', 'CERTIFIED', 'CSBA', 'Certified Strategic Business Analyst™ (CSBA)', 'Strategic business analysis credential.', 13500, 850),
  entry('GAFM', 'CERTIFIED', 'CDS', 'Certified in Data Science™ (CDS)', 'Applied data science for professionals.', 14500, 900),
  entry('GAFM', 'CERTIFIED', 'CMA', 'Certified Marketing Analyst™ (CMA)', 'Marketing analytics professional pathway.', 12500, 780),
  entry('GAFM', 'CERTIFIED', 'CDMP', 'Certified Digital Marketing Professional™ (CDMP)', 'Digital marketing professional credential.', 12500, 780),
  entry('GAFM', 'CERTIFIED', 'CEC', 'Certified E-Commerce Consultant® (CEC)', 'E-commerce consulting designation.', 12500, 780),
  entry('GAFM', 'CHARTERED', 'CHRBP', 'Chartered Human Resources Business Partner™ (CHRBP)', 'HR business partnering at chartered level.', 15500, 960),
  entry('GAFM', 'CHARTERED', 'CHRPM', 'Chartered Human Resources Project Manager™ (CHRPM)', 'HR project leadership designation.', 15500, 960),
  entry('GAFM', 'CHARTERED', 'CSHR', 'Chartered Strategic HR™ (CSHR)', 'Strategic human resources chartered pathway.', 15500, 960),
  entry('GAFM', 'CERTIFIED', 'CHRA', 'Certified Human Resources Analyst™ (CHRA)', 'HR analytics professional credential.', 12500, 780),
  entry('GAFM', 'CERTIFIED', 'CLDM', 'Certified Learning and Development Manager™', 'L&D management professional pathway.', 12500, 780),
  entry('GAFM', 'CERTIFIED', 'CPEA', 'Certified Personal Executive Assistant™ (CPEA)', 'Executive assistance professional credential.', 11500, 720),
  entry('GAFM', 'CHARTERED', 'ChHM', 'Chartered Hospitality Manager™ (ChHM)', 'Hospitality management chartered designation.', 14500, 900),
  entry('GAFM', 'MASTER', 'MHM', 'Master Hotel Manager™ (MHM)', 'Master hotel management designation.', 17500, 1080),
  entry('GAFM', 'REGISTERED', 'RPS', 'Registered Professional Secretary', 'Professional secretary registration pathway.', 10500, 650),
  entry('GAFM', 'CERTIFIED', 'CLC', 'Certified Leadership Consultant', 'Leadership consulting professional pathway.', 13500, 850),
  entry('GAFM', 'CERTIFIED', 'CPRA', 'Certified Public Relations Analyst', 'PR analytics and communication measurement.', 12500, 780),
];

export function getCertificationsByBody(body: CertificationBody) {
  return CERTIFICATIONS_CATALOG.filter((c) => c.body === body);
}

export function getCertificationBySlug(slug: string) {
  return CERTIFICATIONS_CATALOG.find((c) => c.slug === slug || c.code.toLowerCase() === slug.toLowerCase());
}

export function searchCertifications(query: string, body?: CertificationBody) {
  const q = query.trim().toLowerCase();
  let list = body ? getCertificationsByBody(body) : CERTIFICATIONS_CATALOG;
  if (!q) return list;
  return list.filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.tier.toLowerCase().includes(q) ||
      c.summary.toLowerCase().includes(q)
  );
}
