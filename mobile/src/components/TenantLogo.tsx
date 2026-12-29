import React from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

const TENANT_LOGOS: Record<string, ImageSourcePropType> = {
  'tenant-maybank-01': require('../../assets/tenant-logos/maybank.png'),
  'tenant-airasia-02': require('../../assets/tenant-logos/airasia.png'),
  'tenant-grab-03': require('../../assets/tenant-logos/grab.png'),
  'tenant-shopee-04': require('../../assets/tenant-logos/shopee.png'),
  'tenant-cimb-05': require('../../assets/tenant-logos/cimb.png'),
  'tenant-quota-exceeded': require('../../assets/tenant-logos/tng.png')
};

interface TenantLogoProps {
  tenantId: string;
  label?: string;
  size?: 'sm' | 'md' | 'icon';
}

function getFallbackMonogram(tenantId: string, label?: string): string {
  const source = (label?.trim() || tenantId.trim())
    .replace(/^tenant-/i, '')
    .replace(/-\d+$/, '');
  const words = source.split(/[\s_-]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (source.slice(0, 2) || 'AF').toUpperCase();
}

export function TenantLogo({ tenantId, label, size = 'sm' }: TenantLogoProps) {
  const source = TENANT_LOGOS[tenantId];
  const containerStyle =
    size === 'md'
      ? styles.containerMd
      : size === 'icon'
        ? styles.containerIcon
        : styles.containerSm;

  if (!source) {
    return (
      <View style={[containerStyle, styles.fallback]}>
        <Text style={[styles.fallbackText, size === 'icon' && styles.fallbackTextIcon]}>
          {getFallbackMonogram(tenantId, label)}
        </Text>
      </View>
    );
  }

  return (
    <View style={[containerStyle, styles.logoBox]}>
      <Image source={source} style={styles.image} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  logoBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e1e2ef',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center'
  },
  containerSm: {
    width: 48,
    height: 32,
    borderRadius: 9,
    padding: 3
  },
  containerMd: {
    width: 62,
    height: 40,
    borderRadius: 11,
    padding: 4
  },
  containerIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    padding: 2
  },
  image: {
    width: '100%',
    height: '100%'
  },
  fallback: {
    backgroundColor: '#f0eff9',
    borderWidth: 1,
    borderColor: '#d9daeb',
    alignItems: 'center',
    justifyContent: 'center'
  },
  fallbackText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6c4cf6'
  },
  fallbackTextIcon: {
    fontSize: 9
  }
});
