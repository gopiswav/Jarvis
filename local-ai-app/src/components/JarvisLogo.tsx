import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

interface JarvisLogoProps {
  size?: number;
}

const JARVIS_LOGO_IMAGE = require('../../logo/jarvis_logo.jpeg');

/**
 * Displays the Jarvis logo inside a glowing HUD ring.
 */
export const JarvisLogo: React.FC<JarvisLogoProps> = ({ size = 88 }) => {
  const innerSize = Math.round(size * 0.88);

  return (
    <View style={[styles.outerWrap, { width: size, height: size }]}>
      <View
        style={[
          styles.outerRing,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      />
      <View
        style={[
          styles.imageFrame,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          },
        ]}
      >
        <Image
          source={JARVIS_LOGO_IMAGE}
          style={{
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          }}
          resizeMode="cover"
        />
      </View>
      <View style={styles.sparkDot} />
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  outerRing: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.45)',
    borderStyle: 'dashed',
  },
  imageFrame: {
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#38BDF8',
    backgroundColor: '#0B1324',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
  },
  sparkDot: {
    position: 'absolute',
    top: 4,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#34D399',
    borderWidth: 1.5,
    borderColor: '#0B0F17',
  },
});
