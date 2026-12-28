import React, { useEffect, useRef, useState } from 'react';
import { Animated, Text, TextInput, TouchableWithoutFeedback, View } from 'react-native';

export default function FloatingInput({
  label,
  value,
  onChangeText,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  autoCorrect = true,
  autoFocus = false,
  multiline = false,
  numberOfLines = 1,
  prefix = null,
  rightElement = null,
  borderColor = null,
  onFocus,
  onBlur,
  onSubmitEditing,
  containerStyle,
  testID,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef(null);
  const hasValue = value !== undefined && value !== null && String(value).length > 0;
  const isFloated = isFocused || hasValue;

  const anim = useRef(new Animated.Value(isFloated ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: isFloated ? 1 : 0,
      duration: 160,
      useNativeDriver: false,
    }).start();
  }, [anim, isFloated]);

  const labelTop = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [multiline ? 18 : 19, 8],
  });

  const labelFontSize = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [15, 11],
  });

  const labelColor = isFocused ? '#2563EB' : '#6B7280';

  const resolvedBorderColor =
    borderColor || (isFocused ? '#2563EB' : '#D1D5DB');

  const handleFocus = (e) => {
    setIsFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e) => {
    setIsFocused(false);
    onBlur?.(e);
  };

  return (
    <TouchableWithoutFeedback onPress={() => inputRef.current?.focus()}>
      <View
        style={[
          {
            minHeight: multiline ? 96 : 60,
            borderRadius: 16,
            borderWidth: isFocused ? 1.5 : 1,
            borderColor: resolvedBorderColor,
            backgroundColor: isFocused ? '#FFFFFF' : '#F9FAFB',
            paddingHorizontal: 16,
            paddingTop: 22,
            paddingBottom: multiline ? 12 : 8,
            flexDirection: 'row',
            alignItems: multiline ? 'flex-start' : 'center',
            position: 'relative',
          },
          containerStyle,
        ]}
      >
        <Animated.Text
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: prefix ? 36 : 16,
            top: labelTop,
            fontSize: labelFontSize,
            fontWeight: isFloated ? '600' : '400',
            color: labelColor,
          }}
        >
          {label}
        </Animated.Text>

        {prefix ? (
          <Text
            style={{
              fontSize: 15,
              fontWeight: '700',
              color: isFocused ? '#2563EB' : '#9CA3AF',
              marginRight: 4,
              opacity: isFloated ? 1 : 0,
            }}
          >
            {prefix}
          </Text>
        ) : null}

        <TextInput
          ref={inputRef}
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onSubmitEditing={onSubmitEditing}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          autoFocus={autoFocus}
          multiline={multiline}
          numberOfLines={numberOfLines}
          textAlignVertical={multiline ? 'top' : 'center'}
          placeholder=""
          style={{
            flex: 1,
            fontSize: 15,
            fontWeight: '500',
            color: '#111827',
            paddingVertical: 0,
            minHeight: multiline ? 54 : 24,
            outlineStyle: 'none',
          }}
        />

        {rightElement ? (
          <View style={{ marginLeft: 8, alignSelf: multiline ? 'flex-start' : 'center', marginTop: multiline ? -8 : -10 }}>
            {rightElement}
          </View>
        ) : null}
      </View>
    </TouchableWithoutFeedback>
  );
}
