export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      ajustes: {
        Row: {
          efecto_confirmado: number;
          efecto_pagado: number;
          espacio_id: string;
          fecha: string;
          id: string;
          monto: number;
          motivo: string;
          pago_id: string;
          registrado_por: string;
          tipo: Database["public"]["Enums"]["tipo_ajuste"];
        };
        ComputedFields: never;
        Insert: {
          efecto_confirmado?: never;
          efecto_pagado?: never;
          espacio_id: string;
          fecha?: string;
          id?: string;
          monto: number;
          motivo: string;
          pago_id: string;
          registrado_por: string;
          tipo: Database["public"]["Enums"]["tipo_ajuste"];
        };
        Update: {
          efecto_confirmado?: never;
          efecto_pagado?: never;
          espacio_id?: string;
          fecha?: string;
          id?: string;
          monto?: number;
          motivo?: string;
          pago_id?: string;
          registrado_por?: string;
          tipo?: Database["public"]["Enums"]["tipo_ajuste"];
        };
        Relationships: [
          {
            foreignKeyName: "ajustes_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "dinero_pagos";
            referencedColumns: ["espacio_id", "pago_id"];
          },
          {
            foreignKeyName: "ajustes_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "historial_pagos";
            referencedColumns: ["espacio_id", "pago_id"];
          },
          {
            foreignKeyName: "ajustes_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "pagos";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "ajustes_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      auditoria: {
        Row: {
          accion: string;
          antes: Json | null;
          creado_en: string;
          despues: Json | null;
          espacio_id: string;
          fila_id: string;
          id: string;
          responsable_id: string | null;
          tabla: string;
          usuario_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          accion: string;
          antes?: Json | null;
          creado_en?: string;
          despues?: Json | null;
          espacio_id: string;
          fila_id: string;
          id?: string;
          responsable_id?: string | null;
          tabla: string;
          usuario_id?: string | null;
        };
        Update: {
          accion?: string;
          antes?: Json | null;
          creado_en?: string;
          despues?: Json | null;
          espacio_id?: string;
          fila_id?: string;
          id?: string;
          responsable_id?: string | null;
          tabla?: string;
          usuario_id?: string | null;
        };
        Relationships: [];
      };
      categorias: {
        Row: {
          creado_en: string;
          espacio_id: string;
          id: string;
          nombre: string;
          nombre_normalizado: string;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          espacio_id: string;
          id?: string;
          nombre: string;
          nombre_normalizado?: never;
        };
        Update: {
          creado_en?: string;
          espacio_id?: string;
          id?: string;
          nombre?: string;
          nombre_normalizado?: never;
        };
        Relationships: [
          {
            foreignKeyName: "categorias_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
      clientes: {
        Row: {
          creado_en: string;
          creado_por: string;
          espacio_id: string;
          id: string;
          nombre: string;
          nombre_normalizado: string;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          creado_por: string;
          espacio_id: string;
          id?: string;
          nombre: string;
          nombre_normalizado?: never;
        };
        Update: {
          creado_en?: string;
          creado_por?: string;
          espacio_id?: string;
          id?: string;
          nombre?: string;
          nombre_normalizado?: never;
        };
        Relationships: [
          {
            foreignKeyName: "clientes_espacio_id_creado_por_fkey";
            columns: ["espacio_id", "creado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "clientes_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
      confirmacion_partidas: {
        Row: {
          confirmacion_id: string;
          entrega_id: string | null;
          espacio_id: string;
          id: string;
          monto: number;
          pago_id: string;
        };
        ComputedFields: never;
        Insert: {
          confirmacion_id: string;
          entrega_id?: string | null;
          espacio_id: string;
          id?: string;
          monto: number;
          pago_id: string;
        };
        Update: {
          confirmacion_id?: string;
          entrega_id?: string | null;
          espacio_id?: string;
          id?: string;
          monto?: number;
          pago_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "confirmacion_partidas_entrega_id_pago_id_fkey";
            columns: ["entrega_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "entrega_partidas";
            referencedColumns: ["entrega_id", "pago_id"];
          },
          {
            foreignKeyName: "confirmacion_partidas_espacio_id_confirmacion_id_fkey";
            columns: ["espacio_id", "confirmacion_id"];
            isOneToOne: false;
            referencedRelation: "confirmaciones";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "confirmacion_partidas_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "dinero_pagos";
            referencedColumns: ["espacio_id", "pago_id"];
          },
          {
            foreignKeyName: "confirmacion_partidas_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "historial_pagos";
            referencedColumns: ["espacio_id", "pago_id"];
          },
          {
            foreignKeyName: "confirmacion_partidas_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "pagos";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      confirmaciones: {
        Row: {
          clave_idempotencia: string;
          espacio_id: string;
          fecha: string;
          id: string;
          registrado_por: string;
        };
        ComputedFields: never;
        Insert: {
          clave_idempotencia: string;
          espacio_id: string;
          fecha?: string;
          id?: string;
          registrado_por: string;
        };
        Update: {
          clave_idempotencia?: string;
          espacio_id?: string;
          fecha?: string;
          id?: string;
          registrado_por?: string;
        };
        Relationships: [
          {
            foreignKeyName: "confirmaciones_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "confirmaciones_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      entrega_partidas: {
        Row: {
          entrega_id: string;
          espacio_id: string;
          monto: number;
          pago_id: string;
        };
        ComputedFields: never;
        Insert: {
          entrega_id: string;
          espacio_id: string;
          monto: number;
          pago_id: string;
        };
        Update: {
          entrega_id?: string;
          espacio_id?: string;
          monto?: number;
          pago_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "entrega_partidas_espacio_id_entrega_id_fkey";
            columns: ["espacio_id", "entrega_id"];
            isOneToOne: false;
            referencedRelation: "entregas";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "entrega_partidas_espacio_id_entrega_id_fkey";
            columns: ["espacio_id", "entrega_id"];
            isOneToOne: false;
            referencedRelation: "estado_entregas";
            referencedColumns: ["espacio_id", "entrega_id"];
          },
          {
            foreignKeyName: "entrega_partidas_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "dinero_pagos";
            referencedColumns: ["espacio_id", "pago_id"];
          },
          {
            foreignKeyName: "entrega_partidas_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "historial_pagos";
            referencedColumns: ["espacio_id", "pago_id"];
          },
          {
            foreignKeyName: "entrega_partidas_espacio_id_pago_id_fkey";
            columns: ["espacio_id", "pago_id"];
            isOneToOne: false;
            referencedRelation: "pagos";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      entregas: {
        Row: {
          anulado_en: string | null;
          anulado_por: string | null;
          clave_idempotencia: string;
          espacio_id: string;
          fecha: string;
          id: string;
          motivo_anulacion: string | null;
          registrado_por: string;
        };
        ComputedFields: never;
        Insert: {
          anulado_en?: string | null;
          anulado_por?: string | null;
          clave_idempotencia: string;
          espacio_id: string;
          fecha?: string;
          id?: string;
          motivo_anulacion?: string | null;
          registrado_por: string;
        };
        Update: {
          anulado_en?: string | null;
          anulado_por?: string | null;
          clave_idempotencia?: string;
          espacio_id?: string;
          fecha?: string;
          id?: string;
          motivo_anulacion?: string | null;
          registrado_por?: string;
        };
        Relationships: [
          {
            foreignKeyName: "entregas_espacio_id_anulado_por_fkey";
            columns: ["espacio_id", "anulado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "entregas_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entregas_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      espacios: {
        Row: {
          creado_en: string;
          id: string;
          metodo_predeterminado_id: string | null;
          metodos_ocultos: string[];
          moneda: string;
          nombre: string;
          nota_cobro: string | null;
          precio_libra: number | null;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          id?: string;
          metodo_predeterminado_id?: string | null;
          metodos_ocultos?: string[];
          moneda?: string;
          nombre: string;
          nota_cobro?: string | null;
          precio_libra?: number | null;
        };
        Update: {
          creado_en?: string;
          id?: string;
          metodo_predeterminado_id?: string | null;
          metodos_ocultos?: string[];
          moneda?: string;
          nombre?: string;
          nota_cobro?: string | null;
          precio_libra?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "espacios_metodo_predeterminado_id_fkey";
            columns: ["metodo_predeterminado_id"];
            isOneToOne: false;
            referencedRelation: "metodos_pago";
            referencedColumns: ["id"];
          },
        ];
      };
      listados: {
        Row: {
          archivado_en: string | null;
          archivado_por: string | null;
          categoria_id: string | null;
          clase: Database["public"]["Enums"]["clase_listado"];
          creado_en: string;
          creado_por: string;
          espacio_id: string;
          id: string;
          nombre: string;
          nombre_normalizado: string;
          precio: number | null;
          unidad: Database["public"]["Enums"]["unidad_precio"];
        };
        ComputedFields: never;
        Insert: {
          archivado_en?: string | null;
          archivado_por?: string | null;
          categoria_id?: string | null;
          clase: Database["public"]["Enums"]["clase_listado"];
          creado_en?: string;
          creado_por: string;
          espacio_id: string;
          id?: string;
          nombre: string;
          nombre_normalizado?: never;
          precio?: number | null;
          unidad?: Database["public"]["Enums"]["unidad_precio"];
        };
        Update: {
          archivado_en?: string | null;
          archivado_por?: string | null;
          categoria_id?: string | null;
          clase?: Database["public"]["Enums"]["clase_listado"];
          creado_en?: string;
          creado_por?: string;
          espacio_id?: string;
          id?: string;
          nombre?: string;
          nombre_normalizado?: never;
          precio?: number | null;
          unidad?: Database["public"]["Enums"]["unidad_precio"];
        };
        Relationships: [
          {
            foreignKeyName: "listados_espacio_id_archivado_por_fkey";
            columns: ["espacio_id", "archivado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "listados_espacio_id_categoria_id_fkey";
            columns: ["espacio_id", "categoria_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "listados_espacio_id_creado_por_fkey";
            columns: ["espacio_id", "creado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "listados_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
      metodos_pago: {
        Row: {
          activo: boolean;
          espacio_id: string | null;
          id: string;
          nombre: string;
          nombre_normalizado: string;
          posicion: number;
        };
        ComputedFields: never;
        Insert: {
          activo?: boolean;
          espacio_id?: string | null;
          id?: string;
          nombre: string;
          nombre_normalizado?: never;
          posicion: number;
        };
        Update: {
          activo?: boolean;
          espacio_id?: string | null;
          id?: string;
          nombre?: string;
          nombre_normalizado?: never;
          posicion?: number;
        };
        Relationships: [
          {
            foreignKeyName: "metodos_pago_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
      movimientos: {
        Row: {
          anulado_en: string | null;
          anulado_por: string | null;
          clave_idempotencia: string;
          espacio_id: string;
          fecha: string;
          id: string;
          monto: number;
          motivo_anulacion: string | null;
          registrado_por: string;
          tipo: Database["public"]["Enums"]["tipo_movimiento"];
          titulo: string;
        };
        ComputedFields: never;
        Insert: {
          anulado_en?: string | null;
          anulado_por?: string | null;
          clave_idempotencia: string;
          espacio_id: string;
          fecha?: string;
          id?: string;
          monto: number;
          motivo_anulacion?: string | null;
          registrado_por: string;
          tipo: Database["public"]["Enums"]["tipo_movimiento"];
          titulo: string;
        };
        Update: {
          anulado_en?: string | null;
          anulado_por?: string | null;
          clave_idempotencia?: string;
          espacio_id?: string;
          fecha?: string;
          id?: string;
          monto?: number;
          motivo_anulacion?: string | null;
          registrado_por?: string;
          tipo?: Database["public"]["Enums"]["tipo_movimiento"];
          titulo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "movimientos_espacio_id_anulado_por_fkey";
            columns: ["espacio_id", "anulado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "movimientos_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "movimientos_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      pagos: {
        Row: {
          anulado_en: string | null;
          anulado_por: string | null;
          clave_idempotencia: string;
          espacio_id: string;
          fecha: string;
          id: string;
          metodo_pago_id: string;
          monto: number;
          motivo_anulacion: string | null;
          receptor_id: string;
          registrado_en: string;
          registrado_por: string;
          registro_id: string;
          rol_receptor: Database["public"]["Enums"]["rol_responsable"];
          tipo: Database["public"]["Enums"]["tipo_pago"];
        };
        ComputedFields: never;
        Insert: {
          anulado_en?: string | null;
          anulado_por?: string | null;
          clave_idempotencia: string;
          espacio_id: string;
          fecha?: string;
          id?: string;
          metodo_pago_id: string;
          monto: number;
          motivo_anulacion?: string | null;
          receptor_id: string;
          registrado_en?: string;
          registrado_por: string;
          registro_id: string;
          rol_receptor: Database["public"]["Enums"]["rol_responsable"];
          tipo: Database["public"]["Enums"]["tipo_pago"];
        };
        Update: {
          anulado_en?: string | null;
          anulado_por?: string | null;
          clave_idempotencia?: string;
          espacio_id?: string;
          fecha?: string;
          id?: string;
          metodo_pago_id?: string;
          monto?: number;
          motivo_anulacion?: string | null;
          receptor_id?: string;
          registrado_en?: string;
          registrado_por?: string;
          registro_id?: string;
          rol_receptor?: Database["public"]["Enums"]["rol_responsable"];
          tipo?: Database["public"]["Enums"]["tipo_pago"];
        };
        Relationships: [
          {
            foreignKeyName: "pagos_espacio_id_anulado_por_fkey";
            columns: ["espacio_id", "anulado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_receptor_id_fkey";
            columns: ["espacio_id", "receptor_id"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "filas_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "registros";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "saldos_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
          {
            foreignKeyName: "pagos_metodo_pago_id_fkey";
            columns: ["metodo_pago_id"];
            isOneToOne: false;
            referencedRelation: "metodos_pago";
            referencedColumns: ["id"];
          },
        ];
      };
      productos: {
        Row: {
          cantidad: number | null;
          concepto: string;
          creado_en: string;
          espacio_id: string;
          id: string;
          monto: number;
          peso_libras: number | null;
          peso_onzas: number | null;
          peso_oz: number | null;
          posicion: number;
          registrado_por: string;
          registro_id: string;
        };
        ComputedFields: never;
        Insert: {
          cantidad?: number | null;
          concepto: string;
          creado_en?: string;
          espacio_id: string;
          id?: string;
          monto: number;
          peso_libras?: never;
          peso_onzas?: never;
          peso_oz?: number | null;
          posicion?: number;
          registrado_por: string;
          registro_id: string;
        };
        Update: {
          cantidad?: number | null;
          concepto?: string;
          creado_en?: string;
          espacio_id?: string;
          id?: string;
          monto?: number;
          peso_libras?: never;
          peso_onzas?: never;
          peso_oz?: number | null;
          posicion?: number;
          registrado_por?: string;
          registro_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "productos_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "productos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "filas_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
          {
            foreignKeyName: "productos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "registros";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "productos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "saldos_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
        ];
      };
      registro_cambios: {
        Row: {
          antes: NonNullable<Json>;
          autor_id: string;
          creado_en: string;
          despues: NonNullable<Json>;
          espacio_id: string;
          id: string;
          registro_id: string;
        };
        ComputedFields: never;
        Insert: {
          antes: NonNullable<Json>;
          autor_id: string;
          creado_en?: string;
          despues: NonNullable<Json>;
          espacio_id: string;
          id?: string;
          registro_id: string;
        };
        Update: {
          antes?: NonNullable<Json>;
          autor_id?: string;
          creado_en?: string;
          despues?: NonNullable<Json>;
          espacio_id?: string;
          id?: string;
          registro_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "registro_cambios_espacio_id_autor_id_fkey";
            columns: ["espacio_id", "autor_id"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registro_cambios_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "filas_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
          {
            foreignKeyName: "registro_cambios_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "registros";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registro_cambios_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "saldos_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
        ];
      };
      registros: {
        Row: {
          actualizado_en: string;
          cliente_id: string;
          creado_en: string;
          creado_por: string;
          espacio_id: string;
          fecha_devolucion: string | null;
          id: string;
          listado_id: string;
        };
        ComputedFields: never;
        Insert: {
          actualizado_en?: string;
          cliente_id: string;
          creado_en?: string;
          creado_por: string;
          espacio_id: string;
          fecha_devolucion?: string | null;
          id?: string;
          listado_id: string;
        };
        Update: {
          actualizado_en?: string;
          cliente_id?: string;
          creado_en?: string;
          creado_por?: string;
          espacio_id?: string;
          fecha_devolucion?: string | null;
          id?: string;
          listado_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "registros_espacio_id_cliente_id_fkey";
            columns: ["espacio_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registros_espacio_id_cliente_id_fkey";
            columns: ["espacio_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "resumen_clientes";
            referencedColumns: ["espacio_id", "cliente_id"];
          },
          {
            foreignKeyName: "registros_espacio_id_creado_por_fkey";
            columns: ["espacio_id", "creado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registros_espacio_id_listado_id_fkey";
            columns: ["espacio_id", "listado_id"];
            isOneToOne: false;
            referencedRelation: "listados";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registros_espacio_id_listado_id_fkey";
            columns: ["espacio_id", "listado_id"];
            isOneToOne: false;
            referencedRelation: "resumen_listados";
            referencedColumns: ["espacio_id", "listado_id"];
          },
        ];
      };
      responsables: {
        Row: {
          activo: boolean;
          correo: string | null;
          creado_en: string;
          espacio_id: string;
          id: string;
          nombre: string;
          rol: Database["public"]["Enums"]["rol_responsable"];
          usuario_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          activo?: boolean;
          correo?: string | null;
          creado_en?: string;
          espacio_id: string;
          id?: string;
          nombre: string;
          rol?: Database["public"]["Enums"]["rol_responsable"];
          usuario_id?: string | null;
        };
        Update: {
          activo?: boolean;
          correo?: string | null;
          creado_en?: string;
          espacio_id?: string;
          id?: string;
          nombre?: string;
          rol?: Database["public"]["Enums"]["rol_responsable"];
          usuario_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "responsables_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      dinero_pagos: {
        Row: {
          confirmado: number | null;
          espacio_id: string;
          estado_entrega: string | null;
          fecha: string;
          monto: number | null;
          pago_id: string;
          por_confirmar: number | null;
          receptor_id: string;
          registro_id: string;
          sin_entregar: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "pagos_espacio_id_receptor_id_fkey";
            columns: ["espacio_id", "receptor_id"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "filas_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "registros";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "saldos_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
        ];
      };
      estado_entregas: {
        Row: {
          confirmado: number;
          entrega_id: string;
          espacio_id: string;
          estado: string | null;
          fecha: string;
          motivo_anulacion: string | null;
          pagos: number;
          registrado_por: string;
          registrador: string;
          total: number;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "entregas_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entregas_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      filas_registros: {
        Row: {
          cliente: string;
          cliente_id: string;
          conceptos: string | null;
          confirmado: number | null;
          debe: number | null;
          espacio_id: string;
          estado_pago: string | null;
          fecha_devolucion: string | null;
          listado_id: string;
          metodo_ids: string[] | null;
          metodos: string[] | null;
          nombre_normalizado: string;
          pagado: number;
          peso_oz: number | null;
          por_confirmar: number | null;
          productos: number | null;
          receptor_ids: string[] | null;
          registro_id: string;
          sin_entregar: number | null;
          total: number;
          vencido: boolean | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "registros_espacio_id_cliente_id_fkey";
            columns: ["espacio_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registros_espacio_id_cliente_id_fkey";
            columns: ["espacio_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "resumen_clientes";
            referencedColumns: ["espacio_id", "cliente_id"];
          },
          {
            foreignKeyName: "registros_espacio_id_listado_id_fkey";
            columns: ["espacio_id", "listado_id"];
            isOneToOne: false;
            referencedRelation: "listados";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registros_espacio_id_listado_id_fkey";
            columns: ["espacio_id", "listado_id"];
            isOneToOne: false;
            referencedRelation: "resumen_listados";
            referencedColumns: ["espacio_id", "listado_id"];
          },
        ];
      };
      flujo_caja: {
        Row: {
          espacio_id: string | null;
          fecha: string | null;
          id: string | null;
          listado_id: string | null;
          monto: number | null;
          registro_id: string | null;
          tipo: string | null;
          titulo: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      historial_pagos: {
        Row: {
          anulado_en: string | null;
          anulado_por: string | null;
          clase: Database["public"]["Enums"]["clase_listado"];
          cliente: string;
          cliente_id: string;
          confirmado: number;
          espacio_id: string;
          estado_entrega: string | null;
          fecha: string;
          listado: string;
          listado_id: string;
          metodo: string;
          monto: number;
          monto_neto: number;
          motivo_anulacion: string | null;
          pago_id: string;
          por_confirmar: number;
          receptor: string;
          receptor_id: string;
          registrado_en: string;
          registrado_por: string;
          registrador: string;
          registro_id: string;
          rol_receptor: Database["public"]["Enums"]["rol_responsable"];
          sin_entregar: number;
          tipo: Database["public"]["Enums"]["tipo_pago"];
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "pagos_espacio_id_anulado_por_fkey";
            columns: ["espacio_id", "anulado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_receptor_id_fkey";
            columns: ["espacio_id", "receptor_id"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registrado_por_fkey";
            columns: ["espacio_id", "registrado_por"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "filas_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "registros";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "pagos_espacio_id_registro_id_fkey";
            columns: ["espacio_id", "registro_id"];
            isOneToOne: false;
            referencedRelation: "saldos_registros";
            referencedColumns: ["espacio_id", "registro_id"];
          },
        ];
      };
      resumen_clientes: {
        Row: {
          cliente_id: string;
          debe: number | null;
          debe_prestamos: number | null;
          debe_ventas: number;
          espacio_id: string;
          nombre: string;
          nombre_normalizado: string;
          pagado: number;
          registros: number;
          total: number;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "clientes_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
      resumen_cobradores: {
        Row: {
          espacio_id: string;
          por_confirmar: number | null;
          recibido: number | null;
          responsable_id: string;
          sin_entregar: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "pagos_espacio_id_receptor_id_fkey";
            columns: ["espacio_id", "responsable_id"];
            isOneToOne: false;
            referencedRelation: "responsables";
            referencedColumns: ["espacio_id", "id"];
          },
        ];
      };
      resumen_espacios: {
        Row: {
          clase: Database["public"]["Enums"]["clase_listado"];
          confirmado: number | null;
          debe: number | null;
          espacio_id: string;
          listados: number;
          pagado: number | null;
          personas: number | null;
          por_confirmar: number | null;
          sin_entregar: number | null;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "listados_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
      resumen_listados: {
        Row: {
          clase: Database["public"]["Enums"]["clase_listado"];
          confirmado: number;
          debe: number | null;
          espacio_id: string;
          listado_id: string;
          pagado: number;
          personas: number;
          por_confirmar: number;
          sin_entregar: number;
          total: number;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "listados_espacio_id_fkey";
            columns: ["espacio_id"];
            isOneToOne: false;
            referencedRelation: "espacios";
            referencedColumns: ["id"];
          },
        ];
      };
      saldos_registros: {
        Row: {
          archivado_en: string | null;
          clase: Database["public"]["Enums"]["clase_listado"];
          cliente: string;
          cliente_id: string;
          creado_en: string;
          debe: number | null;
          espacio_id: string;
          estado_pago: string | null;
          fecha_devolucion: string | null;
          listado: string;
          listado_id: string;
          pagado: number;
          registro_id: string;
          total: number;
          vencido: boolean | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "registros_espacio_id_cliente_id_fkey";
            columns: ["espacio_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registros_espacio_id_cliente_id_fkey";
            columns: ["espacio_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "resumen_clientes";
            referencedColumns: ["espacio_id", "cliente_id"];
          },
          {
            foreignKeyName: "registros_espacio_id_listado_id_fkey";
            columns: ["espacio_id", "listado_id"];
            isOneToOne: false;
            referencedRelation: "listados";
            referencedColumns: ["espacio_id", "id"];
          },
          {
            foreignKeyName: "registros_espacio_id_listado_id_fkey";
            columns: ["espacio_id", "listado_id"];
            isOneToOne: false;
            referencedRelation: "resumen_listados";
            referencedColumns: ["espacio_id", "listado_id"];
          },
        ];
      };
    };
    Functions: {
      anular_entrega: {
        Args: { p_entrega_id: string; p_motivo: string };
        Returns: undefined;
      };
      anular_movimiento: {
        Args: { p_motivo: string; p_movimiento_id: string };
        Returns: undefined;
      };
      anular_pago: {
        Args: { p_motivo: string; p_pago_id: string };
        Returns: undefined;
      };
      archivar_listado: {
        Args: { p_archivar: boolean; p_listado_id: string };
        Returns: undefined;
      };
      buscar_clientes: {
        Args: {
          p_con_deuda?: boolean;
          p_desde?: number;
          p_espacio_id: string;
          p_limite?: number;
          p_por_deuda?: boolean;
          p_texto?: string;
        };
        Returns: Json;
      };
      buscar_movimientos: {
        Args: {
          p_desde?: number;
          p_dia_desde?: string;
          p_dia_hasta?: string;
          p_espacio_id: string;
          p_limite?: number;
          p_monto?: number;
          p_por_monto?: boolean;
          p_texto?: string;
          p_tipo?: string;
        };
        Returns: Json;
      };
      buscar_pagos: {
        Args: {
          p_cliente_id?: string;
          p_desde?: number;
          p_espacio_id: string;
          p_limite?: number;
          p_listado_id?: string;
          p_metodo_id?: string;
          p_receptor_id?: string;
          p_registro_id?: string;
          p_texto?: string;
          p_tipo?: Database["public"]["Enums"]["tipo_pago"];
        };
        Returns: Json;
      };
      configurar_espacio: {
        Args: { p_cambios: Json; p_espacio_id: string };
        Returns: undefined;
      };
      confirmar_recepcion: {
        Args: {
          p_clave: string;
          p_cobrador_id?: string;
          p_monto?: number;
          p_registro_ids: string[];
        };
        Returns: string;
      };
      crear_espacio: {
        Args: {
          p_clave: string;
          p_nombre: string;
          p_nombre_responsable: string;
        };
        Returns: string;
      };
      crear_listado: {
        Args: {
          p_categoria_id?: string;
          p_clase: Database["public"]["Enums"]["clase_listado"];
          p_clave: string;
          p_espacio_id: string;
          p_nombre: string;
          p_precio?: number;
          p_unidad?: Database["public"]["Enums"]["unidad_precio"];
        };
        Returns: string;
      };
      crear_responsable: {
        Args: {
          p_clave: string;
          p_correo: string;
          p_espacio_id: string;
          p_nombre: string;
          p_rol: Database["public"]["Enums"]["rol_responsable"];
        };
        Returns: string;
      };
      datos_negocio: { Args: { p_espacio_id: string }; Returns: Json };
      datos_registros: {
        Args: {
          p_cliente_id?: string;
          p_desde?: number;
          p_espacio_id: string;
          p_limite?: number;
          p_registro_id?: string;
        };
        Returns: Json;
      };
      dinero_disponible: {
        Args: {
          p_cobrador_id?: string;
          p_espacio_id: string;
          p_registro_ids?: string[];
        };
        Returns: {
          cobrador_id: string;
          personas: number;
          personas_sin_entregar: number;
          por_confirmar: number;
          sin_entregar: number;
        }[];
      };
      duplicar_listado: {
        Args: {
          p_clave: string;
          p_con_personas: boolean;
          p_listado_id: string;
          p_nombre: string;
        };
        Returns: string;
      };
      fijar_devolucion: {
        Args: { p_fecha: string; p_registro_id: string };
        Returns: undefined;
      };
      guardar_metodo: {
        Args: {
          p_activo?: boolean;
          p_espacio_id: string;
          p_metodo_id?: string;
          p_nombre: string;
        };
        Returns: string;
      };
      guardar_persona: {
        Args: {
          p_clave: string;
          p_fecha_devolucion?: string;
          p_listado_id: string;
          p_nombre: string;
          p_productos: Json;
          p_registro_id?: string;
        };
        Returns: string;
      };
      historial_traslados: {
        Args: { p_desde?: number; p_espacio_id: string; p_limite?: number };
        Returns: Json;
      };
      importar_personas: {
        Args: {
          p_clave: string;
          p_filas: Json;
          p_listado_id: string;
          p_receptor_id: string;
        };
        Returns: string;
      };
      registrar_ajuste: {
        Args: {
          p_clave: string;
          p_monto: number;
          p_motivo: string;
          p_pago_id: string;
          p_tipo: Database["public"]["Enums"]["tipo_ajuste"];
        };
        Returns: string;
      };
      registrar_entrega: {
        Args: {
          p_clave: string;
          p_cobrador_id?: string;
          p_monto?: number;
          p_registro_ids: string[];
        };
        Returns: string;
      };
      registrar_movimiento: {
        Args: {
          p_clave: string;
          p_espacio_id: string;
          p_monto: number;
          p_tipo: Database["public"]["Enums"]["tipo_movimiento"];
          p_titulo: string;
        };
        Returns: string;
      };
      registrar_pago: {
        Args: {
          p_clave: string;
          p_fecha?: string;
          p_metodo: string;
          p_monto: number;
          p_receptor_id: string;
          p_registro_id: string;
          p_saldo?: number;
        };
        Returns: string;
      };
      resumen_caja: {
        Args: { p_dia_desde: string; p_espacio_id: string };
        Returns: Json;
      };
      resumen_negocio: { Args: { p_espacio_id: string }; Returns: Json };
      vincular_mi_cuenta: { Args: Record<PropertyKey, never>; Returns: number };
    };
    Enums: {
      clase_listado: "venta" | "prestamo";
      rol_responsable: "Administrador" | "Cobrador";
      tipo_ajuste: "pago" | "sin_entregar" | "recepcion";
      tipo_movimiento: "gasto" | "ingreso";
      tipo_pago: "completo" | "abono";
      unidad_precio: "libra" | "unidad";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      clase_listado: ["venta", "prestamo"],
      rol_responsable: ["Administrador", "Cobrador"],
      tipo_ajuste: ["pago", "sin_entregar", "recepcion"],
      tipo_movimiento: ["gasto", "ingreso"],
      tipo_pago: ["completo", "abono"],
      unidad_precio: ["libra", "unidad"],
    },
  },
} as const;
