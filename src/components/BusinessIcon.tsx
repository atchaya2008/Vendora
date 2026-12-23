import React from 'react';
import { Store } from 'lucide-react';
import { BusinessType } from '../types';

interface BusinessIconProps {
  type?: BusinessType;
  className?: string;
}

export const BusinessIcon: React.FC<BusinessIconProps> = ({ className = 'h-5 w-5' }) => {
  return <Store className={className} />;
};
