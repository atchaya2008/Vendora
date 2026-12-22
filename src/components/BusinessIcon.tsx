import React from 'react';
import { ShoppingBasket, PenTool, Shirt, Pill } from 'lucide-react';
import { BusinessType } from '../types';

interface BusinessIconProps {
  type: BusinessType;
  className?: string;
}

export const BusinessIcon: React.FC<BusinessIconProps> = ({ type, className = 'h-5 w-5' }) => {
  switch (type) {
    case 'grocery':
      return <ShoppingBasket className={className} />;
    case 'stationery':
      return <PenTool className={className} />;
    case 'boutique':
      return <Shirt className={className} />;
    case 'pharmacy':
      return <Pill className={className} />;
  }
};
