import { getSupabaseServiceRole } from './supabase';

const SEED_TENDERS = [
  {
    title: "Design, Supply and Commissioning of 10MW Grid Connected Solar PV Power Plant in Telangana",
    authority: "Solar Energy Corporation of India (SECI)",
    source: "seci",
    source_tender_id: "SECI/C&P/NIT/2026/10MW-TS",
    days_to_deadline: 4, // Red (<7d)
    emd_amount: 1500000,
    estimated_value_text: "₹ 42.5 Crores",
    doc_url: "https://www.seci.co.in/page/tender-notification/download/10mw-ts.pdf",
    source_url: "https://www.seci.co.in/page/tender-notification",
    work_category: "Solar EPC",
    value_bucket: "25Cr+",
    summary: "Design, supply, engineering, construction, and commissioning of a 10MW Grid Connected Solar Photovoltaic Power Plant at TSREDCO land in Telangana. Includes grid connection lines and 5 years of comprehensive operation and maintenance (O&M) services.",
    eligibility_hints: [
      "Minimum annual turnover of ₹ 15 Cr in last 3 financial years",
      "Must have completed 1 solar project of at least 5MW capacity",
      "Electrical contractor license Class A required"
    ],
    raw_text: "SOLAR ENERGY CORPORATION OF INDIA LTD. SECI/C&P/NIT/2026/10MW-TS. NOTICE INVITING TENDER for Design, Engineering, Supply, Construction, Erection, Testing, Commissioning and 5 Years O&M of 10MW Grid Connected Solar PV Power Project in Telangana, India. Estimated project cost is ₹42.5 Cr. EMD required is ₹15,00,000. Document download starting 2026-07-01. Pre-bid meeting scheduled on 2026-07-05. Technical and Financial bid submission deadline is current_date + 4 days. Minimum annual turnover of bidder in last three financial years must be at least ₹15 Crores. The bidder should have successfully executed similar grid-connected solar power projects of cumulative capacity not less than 5MW."
  },
  {
    title: "EPC of 100MW Floating Solar Power Project at Ramagundam Reservoir",
    authority: "National Thermal Power Corporation (NTPC)",
    source: "ntpc",
    source_tender_id: "NTPC/SSC-ER-I/2026/100MW-FL",
    days_to_deadline: 25, // Green (>21d)
    emd_amount: 5000000,
    estimated_value_text: "₹ 450 Crores",
    doc_url: "https://ntpctender.ntpc.co.in/docs/100mw-floating-ramagundam.pdf",
    source_url: "https://ntpctender.ntpc.co.in/",
    work_category: "Solar EPC",
    value_bucket: "25Cr+",
    summary: "EPC package for a 100MW Floating Solar PV Power Project at NTPC Ramagundam Reservoir in Telangana. Covers floaters design, mooring lines anchorage, solar modules supply, inverter stations, and underwater cabling to the substation.",
    eligibility_hints: [
      "Bidder must have completed at least one 10MW or higher capacity floating solar project",
      "Average annual turnover during last 3 years must exceed ₹ 100 Cr",
      "Net worth of the bidder must be positive"
    ],
    raw_text: "NTPC LIMITED. SSC-ER-I. Bid Specification No: NTPC/SSC-ER-I/2026/100MW-FL. Floating Solar EPC package at Ramagundam. Scope: Design, engineering, manufacturing, supply, packing, transportation, installation, testing and commissioning of 100MW floating solar PV project at Ramagundam Reservoir. Estimated cost is ₹ 450 Crores. Earnest Money Deposit: ₹ 50 Lakhs. Technical criteria: Bidder must have designed and commissioned at least one floating solar project of 10MW capacity. Financial criteria: Turnover of the bidder in the last three consecutive fiscal years should not be less than ₹100 Crores. Bid deadline is current_date + 25 days."
  },
  {
    title: "Supply of 5000 Solar Water Pumping Systems under PM-KUSUM Scheme",
    authority: "Telangana State Southern Power Distribution Company (TSSPDCL)",
    source: "tsspdcl",
    source_tender_id: "TSSPDCL/PM-KUSUM/C-IV/2026",
    days_to_deadline: 12, // Amber (7-21d)
    emd_amount: 2500000,
    estimated_value_text: "₹ 35 Crores",
    doc_url: "https://www.tssouthernpower.com/tenders/pm-kusum-5000pumps.pdf",
    source_url: "https://www.tssouthernpower.com/tenders",
    work_category: "Solar EPC",
    value_bucket: "25Cr+",
    summary: "Supply, installation, testing, and commissioning of 5000 off-grid Solar Water Pumping Systems (varying capacities 3HP, 5HP, and 7.5HP) for agricultural consumers in Telangana under the PM-KUSUM Component-B scheme.",
    eligibility_hints: [
      "Must be an indigenous manufacturer of solar water pumps or solar panels",
      "Must have installed at least 500 solar pumps under government programs",
      "Minimum average turnover of ₹ 10 Cr in solar pumping sector"
    ],
    raw_text: "TSSPDCL. Specification No: TSSPDCL/PM-KUSUM/C-IV/2026. Design, manufacture, supply, installation and commissioning of 5000 nos. of off-grid solar water pumping systems of 3 HP, 5 HP and 7.5 HP capacity in Telangana State. Estimated value is ₹ 35 Crores. EMD is ₹25,00,000. Bidder must be an Indian manufacturer of solar PV modules or solar water pumps. Bidder should have successfully supplied and commissioned 500 solar pumps in any State Govt/Central Govt agency. Financial eligibility: minimum average annual turnover of ₹10 Cr during the last 3 financial years. Deadline is current_date + 12 days."
  },
  {
    title: "Supply of 1,00,000 Single Phase Smart Electricity Meters",
    authority: "Government e-Marketplace (GeM)",
    source: "gem",
    source_tender_id: "GEM/2026/B/726351",
    days_to_deadline: 9, // Amber (7-21d)
    emd_amount: 1200000,
    estimated_value_text: "₹ 24 Crores",
    doc_url: "https://bidplus.gem.gov.in/bids/gem-smartmeters-100k.pdf",
    source_url: "https://bidplus.gem.gov.in/bidlists",
    work_category: "Metering",
    value_bucket: "5-25Cr",
    summary: "Procurement of 1,00,000 Single Phase Smart Electricity Meters with RF/Cellular communication modules. Meters must comply with IS 16444 standards and be compatible with existing head-end systems (HES).",
    eligibility_hints: [
      "Meters must be certified under BIS IS 16444",
      "Bidder must have manufactured and supplied at least 50,000 smart meters in India",
      "Turnover of manufacturer must be above ₹ 15 Cr annually"
    ],
    raw_text: "GeM Bid Number: GEM/2026/B/726351. Smart Meter Supply. Description: Supply of 1,00,000 Nos of Single Phase Smart Meters with integrated communication card, meeting IS 16444 specifications. Est. Value: ₹ 24 Crores. EMD: ₹ 12,00,000. Manufacturer must have BIS certification for smart meters. Bidder must have experience of supplying at least 50k smart meters to state utilities in India. Turnover: ₹ 15 Cr average in last 3 years. Bid closing on current_date + 9 days."
  },
  {
    title: "Installation of Smart Meters for Industrial Consumers in Hyderabad",
    authority: "Telangana State Southern Power Distribution Company (TSSPDCL)",
    source: "tsspdcl",
    source_tender_id: "TSSPDCL/ST-METERS/IND/2026",
    days_to_deadline: 15, // Amber (7-21d)
    emd_amount: 600000,
    estimated_value_text: "₹ 12 Crores",
    doc_url: "https://www.tssouthernpower.com/tenders/st-meters-ind.pdf",
    source_url: "https://www.tssouthernpower.com/tenders",
    work_category: "Metering",
    value_bucket: "5-25Cr",
    summary: "Installation, system integration, testing, and commissioning of smart metering infrastructure for HT and LT industrial consumers in Hyderabad metropolitan district. Includes data center linking.",
    eligibility_hints: [
      "Must have executed smart metering installation for at least 10,000 consumers",
      "Electrical license (Grade A) issued by Telangana authority is mandatory",
      "Bidder turnover must be above ₹ 5 Cr in meter installation works"
    ],
    raw_text: "TSSPDCL. Spec No: TSSPDCL/ST-METERS/IND/2026. Installation, integration and commissioning of smart metering systems for HT/LT Industrial consumers in Hyderabad Central. Value: ₹12 Crores. EMD: ₹6,00,000. Criteria: Grade A electrical license of Telangana State. Bidder should have installed and commissioned 10,000 smart meters under a single contract. Financial turnover: ₹5 Cr minimum in smart meter installation works. Bid submission closes current_date + 15 days."
  },
  {
    title: "Operation and Maintenance of 50MW Solar Power Project in Gujarat Solar Park",
    authority: "Solar Energy Corporation of India (SECI)",
    source: "seci",
    source_tender_id: "SECI/C&P/O&M/2026/50MW-OM",
    days_to_deadline: 30, // Green (>21d)
    emd_amount: 500000,
    estimated_value_text: "₹ 2.4 Crores per year",
    doc_url: "https://www.seci.co.in/page/tender-notification/download/50mw-om.pdf",
    source_url: "https://www.seci.co.in/page/tender-notification",
    work_category: "O&M",
    value_bucket: "1-5Cr",
    summary: "Comprehensive Operation and Maintenance services for a 50MW Solar PV Power Project. Covers daily operations, module cleaning, electrical switchyard maintenance, security, and spares management.",
    eligibility_hints: [
      "Must have run O&M of at least one 20MW solar project for 2 consecutive years",
      "Average annual O&M turnover must be above ₹ 1.5 Cr",
      "In-house SCADA monitoring expertise required"
    ],
    raw_text: "SECI. Spec No: SECI/C&P/O&M/2026/50MW-OM. Comprehensive O&M services for 50MW Grid Connected Solar Project. Estimated O&M contract value: ₹ 2.4 Crores annually (5 years total). EMD: ₹ 5,00,000. Experience: The contractor must have executed comprehensive O&M of a single solar plant of 20MW capacity for at least two years. Turn-over: ₹ 1.5 Cr average in O&M sector. Deadline is current_date + 30 days."
  },
  {
    title: "EPC of 400kV Double Circuit Transmission Line for Solar Evacuation",
    authority: "National Thermal Power Corporation (NTPC)",
    source: "ntpc",
    source_tender_id: "NTPC/TRANS/EVAC-IV/2026",
    days_to_deadline: 5, // Red (<7d)
    emd_amount: 1800000,
    estimated_value_text: "₹ 85 Crores",
    doc_url: "https://ntpctender.ntpc.co.in/docs/400kv-transmission-line.pdf",
    source_url: "https://ntpctender.ntpc.co.in/",
    work_category: "Transmission",
    value_bucket: "25Cr+",
    summary: "Engineering, Procurement, and Construction of a 400kV Double Circuit Overhead Transmission Line. Covers tower foundations, erection, conductor stringing, and substation bay extension works.",
    eligibility_hints: [
      "Bidder must have constructed at least 20 km of 220kV or higher transmission line",
      "Must have completed foundation works for transmission towers in riverbed areas",
      "Annual turnover must be above ₹ 40 Cr"
    ],
    raw_text: "NTPC LTD. SPECIFICATION NO: NTPC/TRANS/EVAC-IV/2026. EPC package for 400kV D/C Transmission line. Scope: Design, engineering, tower supply, foundation, erection and stringing of 400kV D/C transmission line (approx 45km). Est. Value: ₹ 85 Crores. EMD: ₹ 18,00,000. Bidder must have executed construction of 20km transmission line of 220kV or above class. Bidder turnover: minimum ₹ 40 Cr in civil/transmission line works. Deadline is current_date + 5 days."
  },
  {
    title: "Supply of 33kV Vacuum Circuit Breakers for Power Substations",
    authority: "Government e-Marketplace (GeM)",
    source: "gem",
    source_tender_id: "GEM/2026/B/719002",
    days_to_deadline: 18, // Amber (7-21d)
    emd_amount: 150000,
    estimated_value_text: "₹ 80 Lakhs",
    doc_url: "https://bidplus.gem.gov.in/bids/gem-vcb-33kv.pdf",
    source_url: "https://bidplus.gem.gov.in/bidlists",
    work_category: "Supply — Equipment",
    value_bucket: "50L-1Cr",
    summary: "Procurement of 25 outdoor-type 33kV Vacuum Circuit Breakers (VCB) with control and relay panels. Breakers must meet IEC standards and be type-tested in NABL certified laboratories.",
    eligibility_hints: [
      "VCBs must have valid type-test reports from NABL accredited lab (CPRI/ERDA)",
      "Bidder must be the original equipment manufacturer (OEM)",
      "Minimum annual turnover of ₹ 50 Lakhs"
    ],
    raw_text: "GeM Bid Number: GEM/2026/B/719002. Product: Outdoor 33kV Vacuum Circuit Breaker with relay panels. Qty: 25. Est. Cost: ₹ 80 Lakhs. EMD: ₹ 1,50,000. Manufacturer must provide type-test certificates from CPRI/ERDA. Turnover: ₹ 50 Lakhs. Deadline is current_date + 18 days."
  },
  {
    title: "Laying of 11kV Underground Cables in Hyderabad Metro Zone",
    authority: "Telangana State Southern Power Distribution Company (TSSPDCL)",
    source: "tsspdcl",
    source_tender_id: "TSSPDCL/UG-CABLES/HYD-METRO/2026",
    days_to_deadline: 20, // Amber (7-21d)
    emd_amount: 250000,
    estimated_value_text: "₹ 4.5 Crores",
    doc_url: "https://www.tssouthernpower.com/tenders/ug-cables-hyd.pdf",
    source_url: "https://www.tssouthernpower.com/tenders",
    work_category: "Transmission",
    value_bucket: "1-5Cr",
    summary: "Excavation, trenching, laying, and testing of 11kV XLPE Underground Cables in Hyderabad Metropolitan region. Includes trenchless drilling (HDD method) in high-traffic commercial zones.",
    eligibility_hints: [
      "Grade A Electrical License of Telangana State is required",
      "Must have laid at least 15 km of underground cables in metropolitan areas",
      "Bidder must own horizontal directional drilling (HDD) equipment"
    ],
    raw_text: "TSSPDCL. SPEC: TSSPDCL/UG-CABLES/HYD-METRO/2026. Underground cabling work for 11kV circuits in Hyderabad city. Value: ₹ 4.5 Crores. EMD: ₹ 2,50,000. Scope: excavation, cable laying, jointing, end termination. HDD method required. Bidders must have Class-A license and experience laying 15km of XLPE underground cables in city roads. Closes on current_date + 20 days."
  },
  {
    title: "Supply of 1500 Solar LED Lanterns for Rural Electrification Programs",
    authority: "Solar Energy Corporation of India (SECI)",
    source: "seci",
    source_tender_id: "SECI/C&P/SUP/2026/LED-LAN",
    days_to_deadline: 8, // Amber (7-21d)
    emd_amount: 50000,
    estimated_value_text: "₹ 25 Lakhs",
    doc_url: "https://www.seci.co.in/page/tender-notification/download/led-lan.pdf",
    source_url: "https://www.seci.co.in/page/tender-notification",
    work_category: "Supply — Equipment",
    value_bucket: "<50L",
    summary: "Supply of 1500 Solar LED Lanterns with integrated lithium iron phosphate batteries and solar charging panels. Intended for distribution in rural areas of northeastern states.",
    eligibility_hints: [
      "OEM or authorized dealer of solar lighting systems",
      "MNRE approved components must be utilized",
      "Manufacturer must have ISO 9001 and ISO 14001 certifications"
    ],
    raw_text: "SECI. NIT: SECI/C&P/SUP/2026/LED-LAN. Supply of 1500 Nos. Solar LED Lanterns with LFP battery. Estimated value: ₹ 25 Lakhs. EMD: ₹ 50,000. MNRE standard compliance required. Bidder must be ISO certified manufacturer. Deadline current_date + 8 days."
  },
  {
    title: "Civil Works for Solar Park Substation Foundation and Fencing",
    authority: "National Thermal Power Corporation (NTPC)",
    source: "ntpc",
    source_tender_id: "NTPC/CIVIL/SUB-FOUND/2026",
    days_to_deadline: 14, // Amber (7-21d)
    emd_amount: 150000,
    estimated_value_text: "₹ 3.2 Crores",
    doc_url: "https://ntpctender.ntpc.co.in/docs/civil-sub-found.pdf",
    source_url: "https://ntpctender.ntpc.co.in/",
    work_category: "Civil",
    value_bucket: "1-5Cr",
    summary: "Civil construction works including reinforced concrete foundations for power transformers, circuit breaker structures, cable trenches, and peripheral chain-link fencing for solar park substation.",
    eligibility_hints: [
      "Registered civil contractor Class-I",
      "Must have completed foundation civil works for at least one 132kV substation",
      "Minimum turnover of ₹ 2 Cr in civil construction works"
    ],
    raw_text: "NTPC Ltd. SPEC: NTPC/CIVIL/SUB-FOUND/2026. Substation civil works at NTPC Solar Park. Value: ₹ 3.2 Crores. EMD: ₹ 1,50,000. Scope: foundations for transformers, towers, cable trenches, structural works, boundary wall. Criteria: Civil contractor Class-I registry. Must have finished civil foundation for 132kV substation or above. Turn-over: ₹ 2 Cr. Closes current_date + 14 days."
  },
  {
    title: "Construction of Control Room Building at 33/11kV Substation in Nalgonda",
    authority: "Telangana State Southern Power Distribution Company (TSSPDCL)",
    source: "tsspdcl",
    source_tender_id: "TSSPDCL/CIVIL/BUILD-NAL/2026",
    days_to_deadline: 3, // Red (<7d)
    emd_amount: 50000,
    estimated_value_text: "₹ 1.5 Crores",
    doc_url: "https://www.tssouthernpower.com/tenders/civil-nalgonda.pdf",
    source_url: "https://www.tssouthernpower.com/tenders",
    work_category: "Civil",
    value_bucket: "1-5Cr",
    summary: "Civil construction of a RCC control room building at the 33/11kV Substation site in Nalgonda. Covers excavation, masonry, plastering, wiring, plumbing, and structural concrete works.",
    eligibility_hints: [
      "Registered civil contractor Class-II or above in Telangana",
      "Experience in constructing government office buildings or substation buildings",
      "Turnover of civil works must be above ₹ 1 Cr"
    ],
    raw_text: "TSSPDCL. Spec: TSSPDCL/CIVIL/BUILD-NAL/2026. Construction of Substation Control Room at Nalgonda. Est. Value: ₹ 1.5 Crores. EMD: ₹ 50,000. Contractor Class-II registry in Telangana. Experience constructing substation control buildings. Turnover: ₹ 1 Cr minimum in last three financial years. Deadline is current_date + 3 days."
  },
  {
    title: "O&M Services for Wind Monitoring Stations in Nalgonda and Khammam",
    authority: "Government e-Marketplace (GeM)",
    source: "gem",
    source_tender_id: "GEM/2026/B/700816",
    days_to_deadline: 2, // Red (<7d)
    emd_amount: 25000,
    estimated_value_text: "₹ 45 Lakhs",
    doc_url: "https://bidplus.gem.gov.in/bids/gem-wind-om.pdf",
    source_url: "https://bidplus.gem.gov.in/bidlists",
    work_category: "O&M",
    value_bucket: "<50L",
    summary: "Operation, calibration, data collation, and maintenance of 5 meteorological wind monitoring masts in Nalgonda and Khammam districts of Telangana. Spanning a 12-month period.",
    eligibility_hints: [
      "Prior experience in calibration and maintenance of wind mast sensors (anemometers, vanes)",
      "Must have completed 1 similar wind mast maintenance contract",
      "Turnover must be above ₹ 15 Lakhs in meteorological service works"
    ],
    raw_text: "GeM Bid Number: GEM/2026/B/700816. Services: Comprehensive maintenance and data acquisition from wind monitoring masts. Qty: 5 masts. Value: ₹ 45 Lakhs. EMD: ₹ 25,000. Bidder must have handled wind mast O&M for government renewable agencies. Turnover: ₹ 15 Lakhs average. Closes current_date + 2 days."
  },
  {
    title: "Consultancy Services for Battery Energy Storage System (BESS) Feasibility Study",
    authority: "Solar Energy Corporation of India (SECI)",
    source: "seci",
    source_tender_id: "SECI/C&P/CON/2026/BESS-FS",
    days_to_deadline: 22, // Green (>21d)
    emd_amount: 30000,
    estimated_value_text: "₹ 35 Lakhs",
    doc_url: "https://www.seci.co.in/page/tender-notification/download/bess-fs.pdf",
    source_url: "https://www.seci.co.in/page/tender-notification",
    work_category: "Other",
    value_bucket: "<50L",
    summary: "Selection of a consultant to carry out a techno-economic feasibility study for a 50MW/200MWh Battery Energy Storage System (BESS) to be integrated with a solar park in southern India.",
    eligibility_hints: [
      "Technical consulting agency with energy storage experts",
      "Must have completed at least 2 feasibility studies or design projects for BESS (>10MWh capacity)",
      "Consulting average turnover must exceed ₹ 20 Lakhs"
    ],
    raw_text: "SECI. Spec No: SECI/C&P/CON/2026/BESS-FS. Selection of consultant for Battery Storage feasibility study. Est. Value: ₹ 35 Lakhs. EMD: ₹ 30,000. Consultants must have executed grid-scale storage designs. Average turnover: ₹ 20 Lakhs. Deadline current_date + 22 days."
  },
  {
    title: "Supply of 3-Phase Step-up Power Transformers for Solar Project Grid Tie-in",
    authority: "National Thermal Power Corporation (NTPC)",
    source: "ntpc",
    source_tender_id: "NTPC/SUP/TRANSFORMERS/2026",
    days_to_deadline: 28, // Green (>21d)
    emd_amount: 400000,
    estimated_value_text: "₹ 6.8 Crores",
    doc_url: "https://ntpctender.ntpc.co.in/docs/solar-transformers.pdf",
    source_url: "https://ntpctender.ntpc.co.in/",
    work_category: "Supply — Equipment",
    value_bucket: "5-25Cr",
    summary: "Supply of 3-Phase 33kV/132kV Step-up Power Transformers. Units must comply with CEA guidelines and be manufactured by approved sub-vendors with proven short-circuit testing histories.",
    eligibility_hints: [
      "Transformer manufacturer approved by national utilities",
      "Short-circuit test certificates from CPRI required for similar ratings",
      "Manufacturer average annual turnover must exceed ₹ 10 Cr"
    ],
    raw_text: "NTPC. Spec: NTPC/SUP/TRANSFORMERS/2026. Supply of 3-Phase Step-up Transformers (33/132kV) for solar park integration. Estimated Value: ₹ 6.8 Crores. EMD: ₹ 4,00,000. Bidder must be utility-approved manufacturer. CPRI test sheets required. Turnover: ₹ 10 Cr. Deadline current_date + 28 days."
  }
];

export async function seedTenders() {
  const supabase = getSupabaseServiceRole();
  const results = [];
  const now = new Date();

  console.log(`Starting seeding process for ${SEED_TENDERS.length} realistic energy tenders...`);

  for (const item of SEED_TENDERS) {
    // 1. Calculate relative dates based on current execution date
    const publishDate = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000); // 2 days ago
    const deadlineDate = new Date(now.getTime() + item.days_to_deadline * 24 * 60 * 60 * 1000); // relative to now

    // Replace placeholders in raw text
    const rawText = item.raw_text
      .replace('current_date + 4 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 25 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 12 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 9 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 15 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 30 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 5 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 18 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 20 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 8 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 14 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 3 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 2 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 22 days', deadlineDate.toLocaleDateString())
      .replace('current_date + 28 days', deadlineDate.toLocaleDateString());

    // 2. Insert into tenders_raw
    const { data: rawData, error: rawError } = await supabase
      .from('tenders_raw')
      .upsert({
        source: item.source,
        source_tender_id: item.source_tender_id,
        title: item.title,
        authority: item.authority,
        publish_date: publishDate.toISOString(),
        deadline: deadlineDate.toISOString(),
        emd_amount: item.emd_amount,
        estimated_value_text: item.estimated_value_text,
        doc_url: item.doc_url,
        source_url: item.source_url,
        raw_text: rawText,
      }, { onConflict: 'source,source_tender_id' })
      .select()
      .single();

    if (rawError) {
      console.error(`Error inserting raw tender ${item.source_tender_id}:`, rawError);
      continue;
    }

    // Determine deadline urgency
    let deadlineUrgency: 'red' | 'amber' | 'green' = 'green';
    if (item.days_to_deadline < 7) deadlineUrgency = 'red';
    else if (item.days_to_deadline <= 21) deadlineUrgency = 'amber';

    // 3. Check if matching tenders row exists, delete it first to avoid conflicts, or upsert
    // Let's check if it exists:
    const { data: existingTender } = await supabase
      .from('tenders')
      .select('id')
      .eq('raw_id', rawData.id)
      .maybeSingle();

    if (existingTender) {
      // Update
      const { error: updateErr } = await supabase
        .from('tenders')
        .update({
          title: item.title,
          authority: item.authority,
          publish_date: publishDate.toISOString(),
          deadline: deadlineDate.toISOString(),
          summary: item.summary,
          work_category: item.work_category,
          value_bucket: item.value_bucket,
          eligibility_hints: item.eligibility_hints,
          deadline_urgency: deadlineUrgency,
          ai_status: 'ok',
        })
        .eq('raw_id', rawData.id);
      
      if (updateErr) {
        console.error(`Error updating summarized tender for raw_id ${rawData.id}:`, updateErr);
      } else {
        results.push({ id: existingTender.id, title: item.title, action: 'updated' });
      }
    } else {
      // Insert
      const { data: tenderData, error: tenderError } = await supabase
        .from('tenders')
        .insert({
          raw_id: rawData.id,
          title: item.title,
          authority: item.authority,
          publish_date: publishDate.toISOString(),
          deadline: deadlineDate.toISOString(),
          summary: item.summary,
          work_category: item.work_category,
          value_bucket: item.value_bucket,
          eligibility_hints: item.eligibility_hints,
          deadline_urgency: deadlineUrgency,
          ai_status: 'ok',
        })
        .select()
        .single();

      if (tenderError) {
        console.error(`Error inserting summarized tender for raw_id ${rawData.id}:`, tenderError);
      } else {
        results.push({ id: tenderData.id, title: item.title, action: 'inserted' });
      }
    }
  }

  console.log(`Seeding process completed. Seeded ${results.length} tenders successfully.`);
  return results;
}
