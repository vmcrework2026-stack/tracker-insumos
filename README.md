# Tracker de Insumos · Recibo

Página web para controlar los insumos de recibo por marca. Muestra el stock, registra las entradas por recibo y descuenta el material que se usa en las órdenes de retrabajo. Los datos se guardan en el Google Sheet **Tracker de Insumos – Recibo**.

## Qué hace la página

- **Inventario:** stock por marca e insumo, con estado (OK, Por agotarse, Stock bajo, Agotado), prioridad, % disponible, último recibo y valor en stock. Filtros por marca, búsqueda y "solo alertas".
- **Registrar recibo:** guarda una entrada de material en la hoja *Recibos*.
- **Registrar consumo:** guarda el material usado en una orden de retrabajo en la hoja *Consumos*. Avisa si la cantidad es mayor que el stock.
- **Movimientos:** historial de recibos y consumos.

Sin conexión, la página abre en **modo demostración** con datos de ejemplo que no se guardan.

## Conectar con el Google Sheet (una sola vez)

1. Abre el Google Sheet y entra a **Extensiones > Apps Script**.
2. Borra lo que haya y pega el contenido de [`apps-script/Code.gs`](apps-script/Code.gs).
3. Cambia `CAMBIA-ESTE-PIN` por un PIN tuyo y guarda.
4. **Implementar > Nueva implementación**, tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
5. Autoriza los permisos y copia la URL que termina en `/exec`.
6. En la página, botón **Conexión**: pega la URL y el PIN.

La URL y el PIN se guardan en cada navegador. Si quieres que la URL ya venga puesta para todos, escríbela en `DEFAULT_URL` dentro de `index.html` (el PIN se sigue pidiendo).

Si cambias el script después: **Implementar > Administrar implementaciones > editar > Versión: Nueva versión**, para que la URL no cambie.

## Agregar insumos o marcas

Se hace en el Google Sheet, pestaña *Inventario*: inserta una fila dentro del grupo de la marca y copia la fila de arriba. La página toma los cambios al pulsar **Actualizar**.
