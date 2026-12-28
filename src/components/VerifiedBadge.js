import React from 'react';
import { MaterialIcons } from '@expo/vector-icons';

export default function VerifiedBadge({ size = 14 }) {
  return (
    <MaterialIcons
      name="verified"
      size={size}
      color="#3B82F6"
      style={{ marginLeft: 4 }}
    />
  );
}
