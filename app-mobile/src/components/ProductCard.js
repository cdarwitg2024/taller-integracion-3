/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * ProductCard: presenta datos y disponibilidad; handleAdd solicita añadir un producto permitido sin escribir stock.
 * Continúa: screens/MenuScreen.js::handleAdd -> App.tsx::addToCart; ProductDetail.js::ProductDetail se abre mediante el callback de detalle.
 * Evidencia: 8726993, b898d03, 9d1fd2f, fa10c1c. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */

// CAM-306 · Funciones vigentes en este archivo.
// - Aportes de Elias: prop `adding` y guard que bloquea un segundo toque antes de `onAdd`.
// - Absorbida de Ariel2200: `ProductCard` refleja la disponibilidad del producto en la tarjeta del catálogo.
// Flujo: `MenuScreen.js` → `ProductCard` → `onPress` / `onAdd` en el propio `MenuScreen`.

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
} from 'react-native';
import AppIcon from './AppIcon';

/**
 * Tarjeta de un producto del menú.
 *
 * Es un componente presentacional y reutilizable: no consulta nada y no sabe
 * de cafeterías ni de Supabase. Solo recibe el producto ya normalizado por
 * `mapProduct` (ver src/screens/MenuScreen.js) y un callback `onAdd`.
 *
 * Contrato que espera del producto:
 *   id, name, description, price, iconName, imageUrl, stock, stockMin, available
 *
 * `onPress` es opcional (FR-08): si viene, la tarjeta completa se vuelve
 * clickeable para abrir el detalle del producto.
 *
 * `onAdd` se dispara únicamente si el producto está disponible. Quien lo use
 * (hoy el carrito, mañana el checkout) no tiene que volver a validar nada.
 */
const ProductCard = ({ product, onAdd, onPress, adding = false }) => {
  const { available, stock, stockMin = 0 } = product;

  // Si la URL de la imagen no carga, conservamos un icono de categoría.
  const [imagenCaida, setImagenCaida] = useState(false);
  // La imagen aparece recién cuando carga (fade), y mientras tanto se ve el
  // icono de categoría:
  const [imagenCargada, setImagenCargada] = useState(false);

  // Si cambia de producto (reutilización del componente en la lista), hay que
  // volver a intentar la imagen nueva.
  useEffect(() => {
    setImagenCaida(false);
    setImagenCargada(false);
  }, [product.imageUrl]);

  const handleAdd = () => {
    if (!available || adding) return;
    onAdd?.(product);
  };

  // "Últimas unidades" aparece solo cuando queda poco respecto al mínimo
  const quedanPocas = available && stock <= stockMin;

  return (
    <TouchableOpacity
      style={[styles.container, !available && styles.containerDisabled]}
      onPress={onPress ? () => onPress(product) : undefined}
      activeOpacity={onPress ? 0.85 : 1}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={
        onPress ? `Ver detalle de ${product.name}` : `${product.name}, ${product.price} pesos`
      }
    >
      <View style={styles.imagePlaceholder}>
        {/*
         * Carga diferida + placeholder que no se vea roto:
         * - El icono queda siempre como capa base, así nunca hay un cuadro
         *   vacío mientras la imagen baja.
         * - La <Image> se monta con opacidad 0 y aparece (fade) recién al
         *   terminar de cargar (onLoad). Si falla, queda el icono.
         * - Esto + FlatList (que sólo renderiza las filas visibles de la
         *   ventana) evita cargar imágenes lejanas.
         */}
        <AppIcon name={product.iconName || 'food'} style={styles.imageIcon} />

        {product.imageUrl && !imagenCaida ? (
          <Image
            source={{ uri: product.imageUrl }}
            style={[
              styles.image,
              { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: imagenCargada ? 1 : 0 },
            ]}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
            onLoad={() => setImagenCargada(true)}
            onError={() => {
              setImagenCaida(true);
              setImagenCargada(false);
            }}
          />
        ) : null}

        {!available && (
          <View style={styles.soldOutOverlay}>
            <Text style={styles.soldOutText}>AGOTADO</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>
          {product.name}
        </Text>

        {!!product.description && (
          <Text style={styles.description} numberOfLines={2}>
            {product.description}
          </Text>
        )}

        <View style={styles.stockRow}>
          {available ? (
            <>
              <View style={[styles.dot, quedanPocas && styles.dotLow]} />
              <Text style={[styles.stockText, quedanPocas && styles.stockTextLow]}>
                {quedanPocas ? `Quedan ${stock}` : 'Disponible'}
              </Text>
            </>
          ) : (
            <>
              <View style={[styles.dot, styles.dotOut]} />
              <Text style={styles.stockText}>No disponible</Text>
            </>
          )}
        </View>

        <View style={styles.bottomRow}>
          <View>
            {product.basePrice > product.price && <Text style={{ textDecorationLine: 'line-through', color: '#82766D', fontSize: 12 }}>
              ${product.basePrice.toLocaleString('es-CL')}
            </Text>}
            <Text style={styles.price}>${product.price.toLocaleString('es-CL')}</Text>
            {product.basePrice > product.price && <Text style={{ color: '#267248', fontSize: 11, fontWeight: '700' }}>Precio en promoción</Text>}
          </View>

          <TouchableOpacity
            style={[styles.addButton, (!available || adding) && styles.disabledButton]}
            onPress={handleAdd}
            disabled={!available || adding}
            accessibilityRole="button"
            accessibilityLabel={
              available ? `Agregar ${product.name} al carrito` : `${product.name} no disponible`
            }
            accessibilityState={{ disabled: !available || adding }}
          >
            <Text style={styles.addButtonText}>
              {available ? (adding ? 'Añadiendo...' : 'Añadir al carrito') : 'No disponible'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 10,
    marginBottom: 12,

    elevation: 3,

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.12,
    shadowRadius: 5,
  },

  // Apagado visualmente cuando no hay stock
  containerDisabled: {
    opacity: 0.62,
  },

  imagePlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 13,
    backgroundColor: '#F3E7DD',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },

  image: {
    width: '100%',
    height: '100%',
  },

  imageIcon: {
    fontSize: 34,
  },

  soldOutOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(74, 51, 44, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  soldOutText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  content: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },

  name: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D2B26',
  },

  description: {
    fontSize: 10,
    color: '#8A7B76',
    marginTop: 2,
  },

  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },

  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#5B8C5A',
    marginRight: 5,
  },

  dotLow: {
    backgroundColor: '#B8860B',
  },

  dotOut: {
    backgroundColor: '#B05A4E',
  },

  stockText: {
    fontSize: 10,
    color: '#5B8C5A',
    fontWeight: '600',
  },

  stockTextLow: {
    color: '#B8860B',
  },

  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 9,
  },

  price: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4A332C',
  },

  addButton: {
    backgroundColor: '#F5F1EE',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },

  disabledButton: {
    backgroundColor: '#D8D3D0',
  },

  addButtonText: {
    color: '#4A332C',
    fontSize: 9,
    fontWeight: '700',
  },
});

export default ProductCard;
