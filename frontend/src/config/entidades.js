import { alunosApi, cursosApi, departamentosApi, professoresApi, unidadesApi } from '../api/recursos'

/*
 * Configuração das telas de listagem dos cadastros.
 * Uma única tela (EntidadeView.vue) lê esta configuração e monta a tabela,
 * evitando cinco telas quase iguais.
 *
 * - colunas[].valor(item, c): calcula o texto da coluna (c = catálogo)
 * - buscaNaApi: a API só tem ?search= para alunos e professores; nas outras
 *   entidades a busca é feita aqui no front-end.
 * - link(item, c): para onde vai o clique na linha.
 */
export const ENTIDADES = {
  alunos: {
    titulo: 'Alunos',
    descricao: 'Estudantes cadastrados e o TCC de cada um.',
    icone: 'aluno',
    chaveEstado: 'alunos',
    api: alunosApi,
    buscaNaApi: true,
    dicaBusca: 'Buscar por nome ou matrícula…',
    colunas: [
      { chave: 'nome', rotulo: 'Nome', principal: true, valor: (a) => a.nome },
      { chave: 'matricula', rotulo: 'Matrícula', valor: (a) => a.matricula },
      { chave: 'curso', rotulo: 'Curso', valor: (a, c) => c.curso(a.curso)?.nome ?? '—' },
      { chave: 'tcc', rotulo: 'TCC', valor: (a, c) => c.tccsDoAluno(a.id)[0]?.titulo ?? 'Sem TCC', secundaria: true },
    ],
    link: (a, c) => {
      const tcc = c.tccsDoAluno(a.id)[0]
      return tcc ? `/tccs/${tcc.id}` : null
    },
  },
  professores: {
    titulo: 'Professores',
    descricao: 'Docentes que orientam e participam de bancas.',
    icone: 'professor',
    chaveEstado: 'professores',
    api: professoresApi,
    buscaNaApi: true,
    dicaBusca: 'Buscar por nome…',
    colunas: [
      { chave: 'nome', rotulo: 'Nome', principal: true, valor: (p) => p.nome },
      { chave: 'departamento', rotulo: 'Departamento', valor: (p, c) => c.departamento(p.departamento)?.nome ?? '—' },
      {
        chave: 'unidade',
        rotulo: 'Unidade',
        valor: (p, c) => c.unidadeDoDepartamento(p.departamento)?.sigla ?? '—',
      },
      {
        chave: 'orientacoes',
        rotulo: 'Orientações',
        numero: true,
        valor: (p, c) => c.estado.tccs.filter((t) => t.orientador === p.id).length,
      },
      {
        chave: 'bancas',
        rotulo: 'Bancas',
        numero: true,
        valor: (p, c) =>
          c.estado.tccs.filter((t) => [t.presidente, t.primeiro_membro, t.segundo_membro].includes(p.id)).length,
      },
    ],
    link: (p) => `/professores/${p.id}`,
  },
  cursos: {
    titulo: 'Cursos',
    descricao: 'Cursos de graduação com alunos cadastrados.',
    icone: 'curso',
    chaveEstado: 'cursos',
    api: cursosApi,
    buscaNaApi: false,
    dicaBusca: 'Buscar por nome, sigla ou código…',
    colunas: [
      { chave: 'nome', rotulo: 'Nome', principal: true, valor: (x) => x.nome },
      { chave: 'sigla', rotulo: 'Sigla', valor: (x) => x.sigla },
      { chave: 'codigo', rotulo: 'Código', valor: (x) => x.codigo },
      { chave: 'alunos', rotulo: 'Alunos', numero: true, valor: (x, c) => c.estado.alunos.filter((a) => a.curso === x.id).length },
      {
        chave: 'tccs',
        rotulo: 'TCCs',
        numero: true,
        valor: (x, c) => c.estado.tccs.filter((t) => c.aluno(t.aluno)?.curso === x.id).length,
      },
    ],
    link: (x) => ({ path: '/tccs', query: { curso: x.id } }),
  },
  departamentos: {
    titulo: 'Departamentos',
    descricao: 'Departamentos e a unidade acadêmica a que pertencem.',
    icone: 'departamento',
    chaveEstado: 'departamentos',
    api: departamentosApi,
    buscaNaApi: false,
    dicaBusca: 'Buscar por nome ou sigla…',
    colunas: [
      { chave: 'nome', rotulo: 'Nome', principal: true, valor: (d) => d.nome },
      { chave: 'sigla', rotulo: 'Sigla', valor: (d) => d.sigla },
      { chave: 'unidade', rotulo: 'Unidade acadêmica', valor: (d, c) => c.unidade(d.unidade_academica)?.sigla ?? '—' },
      {
        chave: 'professores',
        rotulo: 'Professores',
        numero: true,
        valor: (d, c) => c.estado.professores.filter((p) => p.departamento === d.id).length,
      },
    ],
    link: (d) => ({ path: '/estrutura', query: { abrir: d.unidade_academica } }),
  },
  unidades: {
    titulo: 'Unidades acadêmicas',
    descricao: 'Escolas, faculdades e institutos da universidade.',
    icone: 'unidade',
    chaveEstado: 'unidades',
    api: unidadesApi,
    buscaNaApi: false,
    dicaBusca: 'Buscar por nome ou sigla…',
    colunas: [
      { chave: 'nome', rotulo: 'Nome', principal: true, valor: (u) => u.nome },
      { chave: 'sigla', rotulo: 'Sigla', valor: (u) => u.sigla },
      {
        chave: 'departamentos',
        rotulo: 'Departamentos',
        numero: true,
        valor: (u, c) => c.estado.departamentos.filter((d) => d.unidade_academica === u.id).length,
      },
      {
        chave: 'professores',
        rotulo: 'Professores',
        numero: true,
        valor: (u, c) => c.estado.professores.filter((p) => c.departamento(p.departamento)?.unidade_academica === u.id).length,
      },
    ],
    link: (u) => ({ path: '/estrutura', query: { abrir: u.id } }),
  },
}
