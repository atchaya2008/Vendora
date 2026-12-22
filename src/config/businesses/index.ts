import { BusinessConfig, BusinessType } from '../../types';
import { groceryConfig } from './grocery';
import { stationeryConfig } from './stationery';
import { boutiqueConfig } from './boutique';
import { pharmacyConfig } from './pharmacy';

export const BUSINESS_CONFIGS: Record<BusinessType, BusinessConfig> = {
  grocery: groceryConfig,
  stationery: stationeryConfig,
  boutique: boutiqueConfig,
  pharmacy: pharmacyConfig,
};

export const BUSINESS_LIST: BusinessConfig[] = [
  groceryConfig,
  stationeryConfig,
  boutiqueConfig,
  pharmacyConfig,
];

export function getBusinessConfig(type: BusinessType): BusinessConfig {
  return BUSINESS_CONFIGS[type];
}

export { groceryConfig, stationeryConfig, boutiqueConfig, pharmacyConfig };
