export const DEFAULT_STORAGE_LOCATIONS = [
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

const CATEGORY_KEYWORD_RULES = [
  {
    keywords: ['milk', 'cheese', 'butter', 'yogurt', 'curd', 'paneer', 'cream', 'ghee', 'lassi', 'dairy'],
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
    keywords: ['shampoo', 'conditioner', 'soap', 'body wash', 'toothpaste', 'toothbrush', 'deodorant', 'perfume', 'razor', 'sanitizer', 'lotion'],
    categoryCandidates: ['personal care']
  },
  {
    keywords: ['sunscreen', 'moisturizer', 'serum', 'face wash', 'cleanser', 'skincare'],
    categoryCandidates: ['skincare', 'personal care', 'cosmetics']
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
    keywords: ['rice', 'bread', 'pasta', 'noodles', 'flour', 'atta', 'dal', 'lentil', 'cereal', 'oats', 'sugar', 'salt', 'spice', 'oil', 'biscuit', 'snack', 'egg', 'meat', 'chicken', 'fish', 'food'],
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
    keywords: ['shampoo', 'conditioner', 'soap', 'body wash', 'toothpaste', 'toothbrush', 'face wash', 'cleanser', 'razor'],
    location: 'Bathroom Shelf'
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
    if (rule.keywords.some((kw) => cleanName.includes(kw))) {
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
    if (rule.keywords.some((kw) => cleanName.includes(kw))) {
      target = rule.location;
      break;
    }
  }

  if (!target && cleanCat) {
    if (cleanCat.includes('dairy') || cleanCat.includes('fruit') || cleanCat.includes('vegetable')) {
      target = 'Refrigerator';
    } else if (cleanCat.includes('medicine') || cleanCat.includes('health')) {
      target = 'Medicine Box';
    } else if (cleanCat.includes('personal care') || cleanCat.includes('skincare') || cleanCat.includes('cosmetic')) {
      target = 'Bathroom Shelf';
    } else if (cleanCat.includes('food') || cleanCat.includes('beverage')) {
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
