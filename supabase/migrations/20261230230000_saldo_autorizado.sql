-- Pagar todo el saldo exige que siga siendo el que vio la persona.
-- Añadir un parámetro crea otra función: se reemplaza la anterior para que la API no dude entre dos.
drop function public.registrar_pago(uuid, bigint, text, uuid, uuid, timestamptz);

create function public.registrar_pago(
  p_registro_id uuid,
  p_monto bigint,
  p_metodo text,
  p_receptor_id uuid,
  p_clave uuid,
  p_fecha timestamptz default null,
  p_saldo bigint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_espacio_id uuid;
  v_actor public.responsables;
  v_previo public.pagos;
  v_metodo_id uuid;
  v_debe bigint;
  v_monto bigint;
  v_pago_id uuid;
begin
  select espacio_id into v_espacio_id from public.registros where id = p_registro_id;
  v_actor := privado.exigir_responsable(v_espacio_id);
  if p_clave is null then
    raise exception 'Falta la clave que evita pagos duplicados.' using errcode = '22023';
  end if;

  -- Un segundo envío simultáneo espera aquí y luego encuentra el pago ya guardado.
  perform privado.bloquear_registro(p_registro_id);
  select * into v_previo from public.pagos
  where espacio_id = v_espacio_id and clave_idempotencia = p_clave;
  if found then
    if v_previo.registro_id <> p_registro_id
      or v_previo.monto <> coalesce(p_monto, v_previo.monto)
      or (v_previo.tipo = 'completo') <> (p_monto is null)
    then
      raise exception 'La clave ya se usó en otro pago.' using errcode = '23505';
    end if;
    return v_previo.id;
  end if;

  -- Un cobrador solo responde por lo que él recibe: no puede dar por recibido
  -- el dinero en nombre de un administrador ni cargárselo a otro cobrador.
  if v_actor.rol = 'Cobrador' and p_receptor_id is distinct from v_actor.id then
    raise exception 'Como cobrador, solo puedes registrar dinero que recibiste tú.'
      using errcode = '42501';
  end if;
  if not exists (
    select from public.responsables
    where id = p_receptor_id and espacio_id = v_espacio_id and activo
  ) then
    raise exception 'Revisa quién recibió el dinero.' using errcode = '22023';
  end if;
  select id into v_metodo_id from privado.metodos_de(v_espacio_id)
  where nombre = p_metodo and activo;
  if not found then
    raise exception 'Selecciona un método de pago válido.' using errcode = '22023';
  end if;
  if p_fecha > now() then
    raise exception 'La fecha del pago no puede estar en el futuro.' using errcode = '22023';
  end if;

  select debe into v_debe from public.saldos_registros where registro_id = p_registro_id;
  -- Quien paga «todo» autorizó la cifra que vio. Si alguien cobró entretanto, debe confirmarla otra vez.
  if p_monto is null and p_saldo <> v_debe then
    raise exception 'El saldo cambió: ahora debe $%. Revísalo y confirma de nuevo.',
      replace(to_char(v_debe, 'FM999,999,999,990'), ',', '.')
      using errcode = 'CF409';
  end if;
  v_monto := coalesce(p_monto, v_debe);
  if v_monto <= 0 or v_monto > v_debe then
    raise exception 'El monto debe ser mayor a cero y no superar el saldo pendiente.'
      using errcode = '23514';
  end if;

  insert into public.pagos (
    espacio_id, registro_id, tipo, monto, metodo_pago_id, fecha,
    registrado_por, receptor_id, rol_receptor, clave_idempotencia
  ) values (
    v_espacio_id, p_registro_id,
    case when p_monto is null then 'completo' else 'abono' end::public.tipo_pago,
    v_monto, v_metodo_id, coalesce(p_fecha, now()),
    v_actor.id, p_receptor_id, 'Cobrador', p_clave -- el rol lo corrige preparar_pago
  ) returning id into v_pago_id;
  return v_pago_id;
end;
$$;

comment on function public.registrar_pago is
  'Registra un abono, o todo el saldo si p_monto es null. Con p_saldo, solo si el saldo sigue siendo ese. Repetir la misma p_clave devuelve el pago ya registrado.';

revoke execute on function
  public.registrar_pago(uuid, bigint, text, uuid, uuid, timestamptz, bigint) from public, anon;
grant execute on function
  public.registrar_pago(uuid, bigint, text, uuid, uuid, timestamptz, bigint) to authenticated;
