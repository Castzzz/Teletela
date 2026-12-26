//! Onde o mouse cai: a pessoa mira na imagem de UM monitor, e o PC pode ter vários.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Alvo {
    pub tela: Area, // o monitor transmitido
    pub mesa: Area, // todos os monitores juntos
}

fn escala(v: u16, tamanho: i32) -> i32 {
    (i64::from(v) * i64::from(tamanho - 1) / 65535) as i32
}

impl Alvo {
    /// 0..65535 na imagem -> ponto na mesa.
    pub fn ponto(&self, x: u16, y: u16) -> (i32, i32) {
        (self.tela.x + escala(x, self.tela.w), self.tela.y + escala(y, self.tela.h))
    }

    /// Ponto na mesa -> 0..65535 do ponteiro absoluto, que cobre a mesa inteira.
    pub fn absoluto(&self, (px, py): (i32, i32)) -> (u16, u16) {
        let eixo = |p: i32, ini: i32, tam: i32| {
            let n = i64::from((tam - 1).max(1));
            // arredonda: pra baixo, a borda cairia no monitor do lado
            ((i64::from(p - ini) * 65535 + n / 2) / n).clamp(0, 65535) as u16
        };
        (eixo(px, self.mesa.x, self.mesa.w), eixo(py, self.mesa.y, self.mesa.h))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dois_monitores() {
        let dir = Area { x: 1920, y: 0, w: 2560, h: 1440 };
        let a = Alvo { tela: dir, mesa: Area { x: 0, y: 0, w: 4480, h: 1440 } };
        assert_eq!(a.ponto(0, 0), (1920, 0));
        assert_eq!(a.ponto(65535, 65535), (4479, 1439));
        assert_eq!(a.absoluto((1920, 0)), (28093, 0)); // 1920/4479 da mesa
        assert_eq!(a.absoluto((4479, 1439)), (65535, 65535));
    }

    #[test]
    fn monitor_a_esquerda_tem_posicao_negativa() {
        let esq = Area { x: -1920, y: 0, w: 1920, h: 1080 };
        let a = Alvo { tela: esq, mesa: Area { x: -1920, y: 0, w: 3840, h: 1080 } };
        assert_eq!(a.ponto(0, 0), (-1920, 0));
        assert_eq!(a.absoluto(a.ponto(0, 0)), (0, 0));
        assert_eq!(a.ponto(65535, 0).0, -1);
    }
}
