export const DEFAULT_STORAGE_LOCATIONS = [
  'Personal Care Shelf',
  'Refrigerator',
  'Freezer',
  'Kitchen Shelf',
  'Kitchen Cabinet',
  'Bathroom Shelf',
  'Bathroom',
  'Medicine Box',
  'Medicine Cabinet',
  'Other'
];

export const PERSONAL_CARE_SUBCATEGORIES = [
  'Face Care',
  'Hair Care',
  'Body Care',
  'Oral Care',
  'Hygiene'
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(cleanName, kw) {
  // Use word-boundary matching so "cream" never matches "face cream", etc.
  const pattern = new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i');
  return pattern.test(cleanName);
}

const CATEGORY_KEYWORD_RULES = [
  // Personal Care subcategories evaluated BEFORE Dairy Products
  {
    keywords: [
      'face cream', 'face wash', 'sunscreen', 'moisturizer', 'serum', 'cleanser',
      'toner', 'night cream', 'day cream', 'eye cream', 'bb cream', 'cc cream',
      'cold cream', 'skin cream', 'face pack', 'face mask'
    ],
    categoryCandidates: ['face care', 'personal care', 'skincare']
  },
  {
    keywords: ['shampoo', 'conditioner', 'hair oil', 'hair serum', 'hair mask', 'hair gel'],
    categoryCandidates: ['hair care', 'personal care']
  },
  {
    keywords: ['soap', 'body lotion', 'body wash', 'shower gel', 'body butter', 'hand cream', 'foot cream', 'lotion'],
    categoryCandidates: ['body care', 'personal care']
  },
  {
    keywords: ['toothpaste', 'toothbrush', 'mouthwash', 'dental floss'],
    categoryCandidates: ['oral care', 'personal care']
  },
  {
    keywords: ['deodorant', 'perfume', 'razor', 'sanitizer', 'sanitary', 'pads', 'tampon', 'wet wipes', 'hygiene'],
    categoryCandidates: ['hygiene', 'personal care']
  },
  {
    keywords: ['personal care'],
    categoryCandidates: ['personal care']
  },
  // Dairy Products (explicit dairy terms; never bare "cream" without dairy qualifier)
  {
    keywords: [
      'milk', 'cheese', 'butter', 'yogurt', 'curd', 'paneer', 'ghee', 'lassi', 'dairy',
      'ice cream', 'sour cream', 'whipped cream', 'heavy cream', 'fresh cream', 'cooking cream'
    ],
    categoryCandidates: ['dairy products', 'dairy']
  },
  {
    keywords: ['apple', 'banana', 'orange', 'mango', 'tomato', 'potato', 'onion', 'carrot', 'spinach', 'vegetable', 'fruit', 'lemon', 'salad'],
    categoryCandidates: ['fruits and vegetables', 'vegetables', 'fruits', 'food']
  },
  {
    keywords: ['juice', 'tea', 'coffee', 'soda', 'cola', 'drink', 'smoothie', 'beverage', 'water'],
    categoryCandidates: ['beverages', 'food']
  },
  {
    keywords: ['medicine', 'medicines', 'tablet', 'pill', 'capsule', 'syrup', 'paracetamol', 'ibuprofen', 'aspirin', 'antibiotic', 'vitamin', 'ointment', 'drops', 'inhaler', 'bandage'],
    categoryCandidates: ['medicines', 'health']
  },
  {
    keywords: ['lipstick', 'makeup', 'mascara', 'foundation', 'nail polish', 'cosmetic'],
    categoryCandidates: ['cosmetics', 'personal care']
  },
  {
    keywords: ['detergent', 'dishwash', 'bleach', 'cleaner', 'disinfectant', 'cleaning'],
    categoryCandidates: ['cleaning products', 'household products']
  },
  {
    keywords: ['diaper', 'formula', 'baby', 'wipes', 'cerelac'],
    categoryCandidates: ['baby products']
  },
  {
    keywords: ['bread', 'bun', 'croissant', 'cake', 'pastry', 'muffin', 'bagel', 'toast', 'bakery'],
    categoryCandidates: ['bakery', 'food']
  },
  {
    keywords: ['rice', 'dal', 'lentil', 'flour', 'atta', 'wheat', 'sugar', 'salt', 'spice', 'oil', 'pasta', 'noodles', 'oats', 'cereal', 'grocery'],
    categoryCandidates: ['grocery', 'food']
  },
  {
    keywords: ['biscuit', 'snack', 'egg', 'meat', 'chicken', 'fish', 'food'],
    categoryCandidates: ['food']
  }
];

const STORAGE_KEYWORD_RULES = [
  { keywords: ['ice cream', 'frozen', 'peas'], location: 'Freezer' },
  {
    keywords: ['milk', 'curd', 'yogurt', 'paneer', 'butter', 'cheese', 'vegetable', 'vegetables', 'fruit', 'fruits', 'tomato', 'potato', 'onion', 'carrot', 'spinach', 'egg', 'meat', 'chicken', 'fish', 'apple', 'banana', 'juice'],
    location: 'Refrigerator'
  },
  {
    keywords: ['medicine', 'medicines', 'tablet', 'pill', 'capsule', 'syrup', 'paracetamol', 'ibuprofen', 'aspirin', 'vitamin', 'ointment', 'drops', 'inhaler', 'bandage'],
    location: 'Medicine Box'
  },
  {
    keywords: [
      'face cream', 'face wash', 'sunscreen', 'moisturizer', 'serum', 'cleanser', 'toner',
      'night cream', 'day cream', 'hand cream', 'shampoo', 'conditioner', 'soap', 'body lotion',
      'body wash', 'shower gel', 'lotion', 'toothpaste', 'toothbrush', 'mouthwash',
      'deodorant', 'perfume', 'razor', 'sanitizer', 'hygiene'
    ],
    location: 'Personal Care Shelf'
  },
  {
    keywords: ['rice', 'dal', 'lentil', 'flour', 'atta', 'pasta', 'noodles', 'bread', 'oats', 'cereal', 'sugar', 'salt', 'spice', 'oil', 'biscuit', 'snack', 'tea', 'coffee'],
    location: 'Kitchen Shelf'
  }
];

export function suggestCategoryId(productName, categories = []) {
  const cleanName = (productName || '').trim().toLowerCase();
  if (!cleanName || !Array.isArray(categories) || categories.length === 0) return null;

  for (const rule of CATEGORY_KEYWORD_RULES) {
    if (rule.keywords.some((kw) => matchesKeyword(cleanName, kw))) {
      for (const candidate of rule.categoryCandidates) {
        const match = categories.find((c) => c.name?.trim().toLowerCase() === candidate);
        if (match) return String(match.id);
      }
    }
  }
  return null;
}

export function suggestStorageLocation(productName, categoryName = '', availableLocations = DEFAULT_STORAGE_LOCATIONS) {
  const cleanName = (productName || '').trim().toLowerCase();
  const cleanCat = (categoryName || '').trim().toLowerCase();

  let target = '';
  for (const rule of STORAGE_KEYWORD_RULES) {
    if (rule.keywords.some((kw) => matchesKeyword(cleanName, kw))) {
      target = rule.location;
      break;
    }
  }

  if (!target && cleanCat) {
    if (cleanCat.includes('dairy') || cleanCat.includes('fruit') || cleanCat.includes('vegetable')) {
      target = 'Refrigerator';
    } else if (cleanCat.includes('medicine') || cleanCat.includes('health')) {
      target = 'Medicine Box';
    } else if (
      cleanCat.includes('personal care') ||
      cleanCat.includes('face care') ||
      cleanCat.includes('hair care') ||
      cleanCat.includes('body care') ||
      cleanCat.includes('oral care') ||
      cleanCat.includes('hygiene') ||
      cleanCat.includes('skincare') ||
      cleanCat.includes('cosmetic')
    ) {
      target = 'Personal Care Shelf';
    } else if (cleanCat.includes('food') || cleanCat.includes('beverage') || cleanCat.includes('bakery') || cleanCat.includes('grocery')) {
      target = 'Kitchen Shelf';
    }
  }

  if (!target) return null;

  const exact = availableLocations.find((loc) => loc.toLowerCase() === target.toLowerCase());
  return exact || target;
}

export function mergeStorageLocations(serverLocations = [], extraLocation = '') {
  const combined = [...DEFAULT_STORAGE_LOCATIONS];
  if (Array.isArray(serverLocations)) {
    for (const loc of serverLocations) {
      if (typeof loc === 'string' && loc.trim()) {
        combined.push(loc.trim());
      }
    }
  }
  if (extraLocation && extraLocation.trim()) {
    combined.push(extraLocation.trim());
  }
  const seen = new Set();
  return combined.filter((loc) => {
    const key = loc.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
