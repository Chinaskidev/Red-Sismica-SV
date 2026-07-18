import { TipoNecesidad } from '@sismos-sv/types'
import { SmsParserService } from './sms-parser.service'

describe('SmsParserService', () => {
  let parser: SmsParserService

  beforeEach(() => {
    parser = new SmsParserService()
  })

  it('parsea SMS con formato completo', () => {
    const dto = parser.parsear('AYUDA ATRAPADO Edificio 419 3 personas', '+50377778888')

    expect(dto.tipo).toBe(TipoNecesidad.ATRAPADO)
    expect(dto.cantidadPersonas).toBe(3)
    expect(dto.textoUbicacion).toContain('edificio 419')
    expect(dto.telefono).toBe('+50377778888')
    expect(dto.descripcion).toBe('AYUDA ATRAPADO Edificio 419 3 personas')
  })

  it('funciona sin la palabra AYUDA', () => {
    const dto = parser.parsear('herido en la zacamil', '+50377778888')
    expect(dto.tipo).toBe(TipoNecesidad.MEDICO)
  })

  it('ignora tildes al detectar el tipo', () => {
    const dto = parser.parsear('AYUDA MÉDICO cerca del parque', '+50377778888')
    expect(dto.tipo).toBe(TipoNecesidad.MEDICO)
  })

  it('respeta la prioridad cuando hay varias keywords', () => {
    // atrapado + agua en el mismo texto → gana ATRAPADO (más urgente, va primero en REGLAS)
    const dto = parser.parsear('AYUDA atrapado y sin agua en la casa', '+50377778888')
    expect(dto.tipo).toBe(TipoNecesidad.ATRAPADO)
  })

  it('detecta cada tipo de necesidad', () => {
    expect(parser.parsear('AYUDA DESAPARECIDO Juan Perez', '+503').tipo).toBe(TipoNecesidad.DESAPARECIDO)
    expect(parser.parsear('AYUDA AGUA cerca de las canchas', '+503').tipo).toBe(TipoNecesidad.AGUA)
    expect(parser.parsear('AYUDA COMIDA familia sin alimentos', '+503').tipo).toBe(TipoNecesidad.COMIDA)
    expect(parser.parsear('AYUDA REFUGIO necesitamos albergue', '+503').tipo).toBe(TipoNecesidad.REFUGIO)
  })

  it('no confunde "aguacaliente" con la keyword "agua" (word boundary)', () => {
    const dto = parser.parsear('AYUDA estamos en colonia Aguacaliente sin comida', '+503')
    // debe detectar COMIDA, no AGUA — "Aguacaliente" no debe matchear \bagua\w*
    expect(dto.tipo).toBe(TipoNecesidad.COMIDA)
    expect(dto.textoUbicacion).toContain('aguacaliente')
  })

  it('nunca descarta un SMS imparseable — cae en OTRO con texto crudo', () => {
    const dto = parser.parsear('hola necesito que alguien venga porfavor', '+503')

    expect(dto.tipo).toBe(TipoNecesidad.OTRO)
    expect(dto.descripcion).toBe('hola necesito que alguien venga porfavor')
    expect(dto.textoUbicacion).toBeTruthy()
  })

  it('acota cantidadPersonas fuera de rango en vez de rechazar', () => {
    const dto = parser.parsear('AYUDA COMIDA somos 99999 personas', '+503')
    expect(dto.cantidadPersonas).toBe(1000)
  })

  it('cantidadPersonas es undefined si no hay número', () => {
    const dto = parser.parsear('AYUDA AGUA en la colonia', '+503')
    expect(dto.cantidadPersonas).toBeUndefined()
  })

  it('guarda el SMS original completo en descripcion, sin normalizar', () => {
    const original = 'AYUDA Médico URGENTE!!! 2 Personas'
    const dto = parser.parsear(original, '+503')
    expect(dto.descripcion).toBe(original)
  })
  it('detecta "sangrando" via raiz sangr + sufijo largo', () => {
    const dto = parser.parsear('AYUDA esta sangrando mucho', '+503')
    expect(dto.tipo).toBe(TipoNecesidad.MEDICO)
  })
})
