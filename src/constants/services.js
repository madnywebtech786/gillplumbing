// Service catalog sourced from gillplumbing.ca's own category pages
// (Plumbing, Furnace, Heat & Gas, Air Conditioning), verbatim including the
// site's own spelling ("Install Rootop Unit & Repair").
export const SERVICE_CATEGORIES = [
  {
    label: "Plumbing",
    services: [
      "Commercial Plumbing",
      "Residential Plumbing",
      "Custom Home Plumbing",
      "Emergency Plumbing",
      "Drain Cleaning",
      "Install Garburator, Freeze & Dishwasher",
    ],
  },
  {
    label: "Furnace",
    services: [
      "Furnace Installation",
      "Furnace Repair",
      "Install Rootop Unit & Repair",
      "Humidifier Installation",
    ],
  },
  {
    label: "Heat & Gas",
    services: [
      "New Water Heater Install",
      "Water Heater Repair",
      "Tankless Water Heater",
      "Garage Heaters",
      "Indoor Heater",
      "Fireplace Repair",
      "Gas Line",
    ],
  },
  {
    label: "Air Conditioning",
    services: [
      "Air Conditioner Installation",
      "HVAC Services",
      "Humidifier",
    ],
  },
];

export const ALL_SERVICE_NAMES = SERVICE_CATEGORIES.flatMap((category) => category.services);

// Sentinel dropdown value for "performed a service not in the catalog" -
// never stored; forms collect free text alongside it and the resolved text
// is what actually gets validated/saved as serviceName/serviceSnapshot (see
// the withResolvedServiceName helpers in booking.js/jobReport.js's
// validation schemas).
export const OTHER_SERVICE_VALUE = "__OTHER__";
