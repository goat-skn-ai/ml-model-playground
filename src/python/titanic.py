from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder

# titanic.csv를 실행할 파일과 같은 폴더에 둔다.
table = pd.read_csv('titanic.csv')
numbers = ['Pclass', 'Age', 'SibSp', 'Parch', 'Fare']
categories = ['Sex', 'Embarked']
X = table[numbers + categories]
y = table['Survived'].to_numpy()


def make_processor():
    return ColumnTransformer([
        ('number', SimpleImputer(strategy='median'), numbers),
        ('category', make_pipeline(
            SimpleImputer(strategy='most_frequent'),
            OneHotEncoder(handle_unknown='ignore', sparse_output=False)
        ), categories)
    ], verbose_feature_names_out=False)
